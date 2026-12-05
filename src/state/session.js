/**
 * Session state — mock by default, Firebase Auth when configured.
 *
 * Without `VITE_FIREBASE_*` config (see `.env.example`) this module keeps
 * the original in-memory mock session: sign-in is instant and lost on
 * refresh, by design. With config present, `initSession()` (called once at
 * app boot) subscribes to Firebase Auth state and every session change
 * flows through the same listeners, so views never branch on the backend.
 * Nothing here stores or should ever store passwords.
 */

import { firebaseEnabled, getFirebase, mapAuthError } from './firebase.js';

const listeners = new Set();

let current = null; // { email: string, uid?: string } | null
let authWired = false;

/** @returns {{ email: string, uid?: string } | null} */
export function getSession() {
  return current;
}

export function isAuthenticated() {
  return current !== null;
}

/** @param {(session: { email: string, uid?: string } | null) => void} fn */
export function onSessionChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(current);
}

/**
 * Wire Firebase Auth state (idempotent). Call once at boot; no-op when
 * Firebase is not configured.
 */
export function initSession() {
  if (authWired || !firebaseEnabled()) return;
  authWired = true;
  getFirebase().then(({ auth }) => {
    import('firebase/auth').then(({ onAuthStateChanged }) => {
      onAuthStateChanged(auth, (user) => {
        current = user ? { email: user.email, uid: user.uid } : null;
        emit();
      });
    });
  });
}

/**
 * Sign in (or register). Returns a result object instead of throwing so
 * the login form can surface Firebase's mapped error copy.
 * @param {string} email
 * @param {string} [password] - required when Firebase is configured
 * @param {{ register?: boolean }} [opts]
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function signIn(email, password = '', { register = false } = {}) {
  if (!firebaseEnabled()) {
    current = { email };
    emit();
    return { ok: true };
  }
  const { auth } = await getFirebase();
  const fba = await import('firebase/auth');
  try {
    if (register) {
      await fba.createUserWithEmailAndPassword(auth, email, password);
    } else {
      await fba.signInWithEmailAndPassword(auth, email, password);
    }
    // onAuthStateChanged sets `current` and emits before resolving here.
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

export function signOut() {
  if (firebaseEnabled()) {
    getFirebase().then(({ auth }) => {
      import('firebase/auth').then(({ signOut: fbSignOut }) => fbSignOut(auth));
    });
  }
  current = null;
  emit();
}