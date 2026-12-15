import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { JSDOM_TEST_TIMEOUT_MS, TEST_WORKERS } from '../../scripts/vitest-shared.mjs';

// The tests of the dashboard: jsdom, the app's aliases, one setup file for the server, the clock
// zone and the language.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@tillerly/contracts': fileURLToPath(new URL('../api/src', import.meta.url)),
      '@tillerly/runner/protocol': fileURLToPath(
        new URL('../runner/src/protocol', import.meta.url),
      ),
      '@tillerly/desktop/bridge': fileURLToPath(new URL('../desktop/src/bridge', import.meta.url)),
      // The interface's package (D178), read from its sources: the atoms, molecules, organisms and
      // templates, their words and the theme.
      '@tillerly/ui': fileURLToPath(new URL('../../packages/ui/src', import.meta.url)),
    },
  },
  test: {
    // Half the machine's cores (scripts/vitest-shared.mjs).
    maxWorkers: TEST_WORKERS,
    testTimeout: JSDOM_TEST_TIMEOUT_MS,
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    environmentOptions: { jsdom: { url: 'http://localhost:5173/' } },
  },
});
