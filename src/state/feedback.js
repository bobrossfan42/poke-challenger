/**
 * Feedback delivery (Contact page) — Firestore-backed when configured.
 *
 * With the Firebase connection present (six `VITE_FIREBASE_*` vars, see
 * `.env.example`) feedback lands in the append-only `feedback` collection
 * (owner-only reads; the owner reviews submissions in the console or via
 * CLI export). Without configuration the form says so honestly instead of
 * faking a successful send — spec §4.2: never silently approximate.
 */

import { firebaseEnabled, getFirebase } from './firebase.js';

/** Mirror of the Firestore rules' message bound. */
const MESSAGE_MAX = 2000;

/**
 * @param {{ name: string, email: string, message: string }} payload
 * @returns {Promise<{ ok: boolean, id?: string, error?: string }>}
 */
export async function submitFeedback({ name, email, message }) {
  if (!firebaseEnabled()) {
    return {
      ok: false,
      error: 'Feedback delivery is not configured in this build (no Firebase connection).',
    };
  }
  const trimmed = message.trim();
  if (trimmed.length === 0 || trimmed.length > MESSAGE_MAX) {
    return { ok: false, error: 'Message must be between 1 and 2000 characters.' };
  }
  try {
    const { db } = await getFirebase();
    const fs = await import('firebase/firestore');
    const ref = await fs.addDoc(fs.collection(db, 'feedback'), {
      name: String(name ?? '').trim(),
      email: String(email ?? '').trim(),
      message: trimmed,
      createdAt: fs.serverTimestamp(),
    });
    return { ok: true, id: ref.id };
  } catch (err) {
    return { ok: false, error: err?.message ?? 'Feedback could not be sent. Please try again.' };
  }
}