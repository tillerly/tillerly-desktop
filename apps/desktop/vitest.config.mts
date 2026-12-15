import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { TEST_WORKERS } from '../../scripts/vitest-shared.mjs';

// Tillerly Desktop's tests (D200): its main process, its services and its packaging. They read the
// Runner's protocol and the API's contracts as the desktop's build does, by their sources.
export default defineConfig({
  resolve: {
    alias: {
      '@tillerly/contracts': fileURLToPath(new URL('../api/src', import.meta.url)),
      '@tillerly/runner/protocol': fileURLToPath(
        new URL('../runner/src/protocol', import.meta.url),
      ),
    },
  },
  test: {
    // Half the machine's cores (scripts/vitest-shared.mjs).
    maxWorkers: TEST_WORKERS,
    include: ['test/**/*.spec.ts'],
    environment: 'node',
  },
});
