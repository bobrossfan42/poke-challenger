/**
 * Session state — MOCK implementation.
 *
 * Holds the signed-in user in memory only (lost on refresh, by design).
 * Phase 5 replaces this with Firebase Authentication: registration,
 * real persistence, logout and password reset. Nothing here stores
 * or should ever store passwords.
 */

const listeners = new Set();

let current = null; // { email: string } | null

/** @returns {{ email: string } | null} */
export function getSession() {
  return current;
}

/**
 * Mock sign-in. Phase 5 replaces this with Firebase Auth.
 * @param {string} email
 */
export function signIn(email) {
  current = { email };
  emit();
}

export function signOut() {
  current = null;
  emit();
}

export function isAuthenticated() {
  return current !== null;
}

/** @param {(session: { email: string } | null) => void} fn */
export function onSessionChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(current);
}