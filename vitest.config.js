import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Pin the Firebase gate off for the suite regardless of any local
    // `.env` (see tests/setup.js). Individual tests re-stub as needed.
    setupFiles: ['./tests/setup.js'],
  },
});