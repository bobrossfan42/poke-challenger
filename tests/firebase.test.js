// @vitest-environment happy-dom
/**
 * Phase 5 Firebase layer — the SDK is mocked so the suite runs headless
 * with AND without config. The gate-off behavior must stay exactly as it
 * was before Phase 5 (mock session + device-local history); the gate-on
 * behavior proves the auth flow, the one-time device→cloud migration, and
 * the write-through cache.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => ({
  batchSet: vi.fn(),
  batchCommit: vi.fn(async () => {}),
  addDoc: vi.fn(async () => ({ id: 'fb-1' })),
  authListeners: new Set(),
  authUser: { value: null },
}));

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({ name: '[mock]' })),
  getApps: vi.fn(() => []),
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({ kind: 'auth' })),
  onAuthStateChanged: vi.fn((auth, cb) => {
    h.authListeners.add(cb);
    return () => h.authListeners.delete(cb);
  }),
  signInWithEmailAndPassword: vi.fn(async (auth, email, pw) => {
    if (pw !== 'shadow4ever') {
      throw Object.assign(new Error('bad credential'), { code: 'auth/invalid-credential' });
    }
    h.authUser.value = { email, uid: 'uid-1' };
    for (const cb of h.authListeners) cb(h.authUser.value);
    return { user: h.authUser.value };
  }),
  createUserWithEmailAndPassword: vi.fn(async (auth, email) => {
    h.authUser.value = { email, uid: 'uid-1' };
    for (const cb of h.authListeners) cb(h.authUser.value);
    return { user: h.authUser.value };
  }),
  signOut: vi.fn(async () => {
    h.authUser.value = null;
    for (const cb of h.authListeners) cb(null);
  }),
  sendPasswordResetEmail: vi.fn(async () => {}),
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({ kind: 'db' })),
  doc: vi.fn((...parts) => ({ path: parts.join('/') })),
  collection: vi.fn((...parts) => ({ path: parts.join('/') })),
  getDoc: vi.fn(async () => ({ exists: () => false, data: () => ({}) })),
  getDocs: vi.fn(async () => ({ forEach: () => {} })),
  writeBatch: vi.fn(() => ({ set: h.batchSet, commit: h.batchCommit })),
  addDoc: h.addDoc,
  increment: vi.fn((n) => ({ inc: n })),
  serverTimestamp: vi.fn(() => 'TS'),
}));

const ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

function stubConfig() {
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'k');
  vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'p.firebaseapp.com');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'p');
  vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', 'p.appspot.com');
  vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '1');
  vi.stubEnv('VITE_FIREBASE_APP_ID', '1:1:web:1');
}

let session;
let history;
let fb;
let feedback;

async function freshModules() {
  vi.resetModules();
  session = await import('../src/state/session.js');
  history = await import('../src/state/history.js');
  fb = await import('../src/state/firebase.js');
  feedback = await import('../src/state/feedback.js');
}

beforeEach(() => {
  localStorage.clear();
  h.batchSet.mockClear();
  h.batchCommit.mockClear();
  h.addDoc.mockClear();
  h.authListeners.clear();
  h.authUser.value = null;
});

afterEach(() => {
  // Re-pin the gate OFF (as tests/setup.js does) instead of unstubbing to
  // the ambient `.env`, which now carries real config and would flip the
  // gate ON mid-file after a gate-on test.
  for (const key of ENV_KEYS) {
    vi.stubEnv(key, '');
  }
});

describe('gate off (no Firebase config)', () => {
  beforeEach(async () => {
    await freshModules();
  });

  it('reports disabled and names the missing vars', () => {
    const status = fb.firebaseStatus();
    expect(status.enabled).toBe(false);
    for (const key of ENV_KEYS) expect(status.missing).toContain(key);
  });

  it('mock sign-in keeps the session contract', async () => {
    const res = await session.signIn('ash@example.com');
    expect(res).toEqual({ ok: true });
    expect(session.getSession()).toEqual({ email: 'ash@example.com' });
    expect(history.isCloudScoped()).toBe(false);
  });

  it('history stays device-local', () => {
    history.recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [1] });
    expect(history.badgeCountFor('pewter')).toBe(1);
    expect(history.listRuns()).toHaveLength(1);
  });

  it('maps auth error codes to player-facing copy', () => {
    expect(fb.mapAuthError({ code: 'auth/invalid-credential' })).toBe(
      'Email or password is incorrect.',
    );
    expect(fb.mapAuthError({ code: 'auth/email-already-in-use' })).toContain('already exists');
    expect(fb.mapAuthError({ code: 'auth/weak-password' })).toContain('at least 6');
    expect(fb.mapAuthError({})).toContain('Authentication failed');
  });
});

describe('gate on (config present, SDK mocked)', () => {
  beforeEach(async () => {
    stubConfig();
    await freshModules();
  });

  it('wires auth state and runs the real credential flow', async () => {
    session.initSession();
    await vi.waitFor(() => expect(h.authListeners.size).toBe(1));

    const bad = await session.signIn('ash@example.com', 'wrong');
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe('Email or password is incorrect.');
    expect(session.getSession()).toBeNull();

    const res = await session.signIn('ash@example.com', 'shadow4ever');
    expect(res.ok).toBe(true);
    expect(session.getSession()).toEqual({ email: 'ash@example.com', uid: 'uid-1' });
  });

  it('scopes history to the cloud and migrates the device record once', async () => {
    // A device record from before the sign-in.
    history.recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [1] });
    expect(history.badgeCountFor('pewter')).toBe(1);

    session.initSession();
    await vi.waitFor(() => expect(h.authListeners.size).toBe(1));
    await session.signIn('ash@example.com', 'shadow4ever');
    await history.whenSynced();

    expect(history.isCloudScoped()).toBe(true);
    // Migration folded the device ledger into the cloud ledger exactly once.
    expect(history.badgeCountFor('pewter')).toBe(1);
    expect(h.batchSet).toHaveBeenCalled();

    // Write-through: a new run updates the cloud cache immediately.
    history.recordRun({ gymId: 'pewter', outcome: 'lost', badgeAwarded: false, team: [1] });
    expect(history.listRuns()).toHaveLength(2);
    expect(history.badgeCountFor('pewter')).toBe(1);
  });

  it('stores the authenticated user record (assignment req 3)', async () => {
    session.initSession();
    await vi.waitFor(() => expect(h.authListeners.size).toBe(1));
    await session.signIn('ash@example.com', 'shadow4ever');
    await history.whenSynced();
    const profileCall = h.batchSet.mock.calls.find(
      ([, data]) => data && data.email === 'ash@example.com',
    );
    expect(profileCall).toBeTruthy();
    expect(profileCall[1].lastLoginAt).toBe('TS');
    // Fresh cloud doc on first sign-in: first-login date recorded too.
    expect(profileCall[1].firstLoginAt).toBe('TS');
  });

  it('writes feedback to the collection when configured', async () => {
    await freshModules();
    const res = await feedback.submitFeedback({
      name: 'Ash',
      email: 'ash@example.com',
      message: '  Great gym!  ',
    });
    expect(res.ok).toBe(true);
    expect(h.addDoc).toHaveBeenCalledTimes(1);
    const [, data] = h.addDoc.mock.calls[0];
    expect(data.message).toBe('Great gym!');
    expect(data.name).toBe('Ash');
  });

  it('refuses to fake a send when unconfigured', async () => {
    for (const key of ENV_KEYS) vi.stubEnv(key, '');
    await freshModules();
    const res = await feedback.submitFeedback({
      name: 'Ash',
      email: 'ash@example.com',
      message: 'hello',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('not configured');
    expect(h.addDoc).not.toHaveBeenCalled();
  });

  it('falls back to the device store after sign-out', async () => {
    session.initSession();
    await vi.waitFor(() => expect(h.authListeners.size).toBe(1));
    await session.signIn('ash@example.com', 'shadow4ever');
    await history.whenSynced();
    expect(history.isCloudScoped()).toBe(true);

    session.signOut();
    expect(history.isCloudScoped()).toBe(false);
    expect(session.getSession()).toBeNull();
  });
});