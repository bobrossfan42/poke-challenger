/**
 * Global test setup — pins the Firebase gate OFF for the whole suite.
 *
 * Vitest loads `.env` through Vite, so once a real config exists in the
 * repo root's `.env`, `import.meta.env` would carry it into every test
 * file and flip the gate on (real network calls from happy-dom tests).
 * Stubbing the six vars empty here makes the gate deterministic: tests
 * that want the gate ON re-stub real values explicitly
 * (see tests/firebase.test.js `stubConfig`).
 */
import { vi } from 'vitest';

const FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

for (const key of FIREBASE_ENV_KEYS) {
  vi.stubEnv(key, '');
}