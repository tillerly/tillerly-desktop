import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { JSDOM_TEST_TIMEOUT_MS, TEST_WORKERS } from '../../scripts/vitest-shared.mjs';

// The tests of the interface's package, alone: jsdom, its own alias, and a setup that gives i18next
// the package's bundle only — what an application adds to it is the application's to test.
export default defineConfig({
  resolve: {
    alias: {
      '@tillerly/ui': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Half the machine's cores (scripts/vitest-shared.mjs).
    maxWorkers: TEST_WORKERS,
    testTimeout: JSDOM_TEST_TIMEOUT_MS,
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
  },
});
