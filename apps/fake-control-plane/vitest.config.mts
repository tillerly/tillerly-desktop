import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { TEST_WORKERS } from '../../scripts/vitest-shared.mjs';

// The fake's tests read the API's contracts and the Runner's protocol from their sources, as its
// typecheck and `npm run fake` do (tsconfig.json's paths): no build first; and the rest of the Runner
// (`@runner/*`), for the test that runs a real Runner on the fake — its tests only, never its
// sources (npm run boundaries).
export default defineConfig({
  resolve: {
    alias: {
      '@runner': fileURLToPath(new URL('../runner', import.meta.url)),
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
