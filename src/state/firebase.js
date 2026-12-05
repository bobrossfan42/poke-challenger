/**
 * Firebase integration layer (Phase 5) — dormant until configured.
 *
 * The app runs fully without any Firebase config: every entry point here
 * reports "disabled" when the `VITE_FIREBASE_*` vars are missing (see
 * `.env.example`), and session.js / history.js fall back to the mock
 * session + device-local store. Drop a filled `.env` in the repo root and
 * the same interfaces activate Firebase Auth + Firestore on boot.
 *
 * The web-app config is a public identifier set (it ships in every client
 * build); real secrets (service-account keys, CI tokens) never enter this
 * codebase — they belong to the deploy step only.
 */

let cached = null;

/** env var name → Firebase config field */
const CONFIG_PAIRS = [
  ['VITE_FIREBASE_API_KEY', 'apiKey'],
  ['VITE_FIREBASE_AUTH_DOMAIN', 'authDomain'],
  ['VITE_FIREBASE_PROJECT_ID', 'projectId'],
  ['VITE_FIREBASE_STORAGE_BUCKET', 'storageBucket'],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'messagingSenderId'],
  ['VITE_FIREBASE_APP_ID', 'appId'],
];

/** @returns {{ cfg: object, missing: string[] }} `missing` lists the env
 * var NAMES still absent, so diagnostics point at the exact `.env` line. */
function readConfig() {
  const env = import.meta.env ?? {};
  const cfg = {};
  const missing = [];
  for (const [envKey, cfgKey] of CONFIG_PAIRS) {
    if (env[envKey]) cfg[cfgKey] = env[envKey];
    else missing.push(envKey);
  }
  return { cfg, missing };
}

/**
 * @returns {{ enabled: boolean, missing: string[] }} `missing` names the
 * config vars still absent — useful for diagnostics in the UI or tests.
 */
export function firebaseStatus() {
  const { missing } = readConfig();
  return { enabled: missing.length === 0, missing };
}

export function firebaseEnabled() {
  return firebaseStatus().enabled;
}

/**
 * Lazy-init the Firebase app + auth + firestore handles (dynamic import so
 * the SDK only loads once config exists).
 * @returns {Promise<{app: object, auth: object, db: object}|null>}
 */
export async function getFirebase() {
  if (cached) return cached;
  if (!firebaseEnabled()) return null;
  const { cfg } = readConfig();
  const { initializeApp, getApps } = await import('firebase/app');
  const { getAuth } = await import('firebase/auth');
  const { getFirestore } = await import('firebase/firestore');
  const app = getApps().length ? getApps()[0] : initializeApp(cfg);
  cached = { app, auth: getAuth(app), db: getFirestore(app) };
  return cached;
}

/**
 * Map Firebase auth error codes to player-facing copy (no raw codes in UI).
 * @param {{ code?: string, message?: string }} err
 * @returns {string}
 */
export function mapAuthError(err) {
  switch (err?.code ?? '') {
    case 'auth/invalid-email':
      return 'That email address is not valid.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.';
    case 'auth/email-already-in-use':
      return 'An account with that email already exists — sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts — wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network problem reaching Firebase — check your connection.';
    default:
      return err?.message ?? 'Authentication failed. Please try again.';
  }
}