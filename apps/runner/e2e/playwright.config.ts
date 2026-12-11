import { defineConfig } from '@playwright/test';
import { DASHBOARD_VIDEO_SIZE, RESULTS_DIR, TEST_MS } from './e2e.constants';

// Tillerly Desktop's end-to-end specs: the application started in Electron by Playwright against
// the fake control plane — no API, no database — and filmed, each test watched as the repository's
// end-to-end tests are. npm run e2e:desktop; apart from npm run verify.
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  globalSetup: './global-setup.ts',
  // Each test starts its own fake control plane and application: one at a time keeps their windows
  // and their videos apart.
  workers: 1,
  fullyParallel: false,
  timeout: TEST_MS,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: `${RESULTS_DIR}/report`, open: 'never' }]],
  outputDir: `${RESULTS_DIR}/tests`,
  use: {
    trace: 'retain-on-failure',
    video: { mode: 'on', size: DASHBOARD_VIDEO_SIZE },
    screenshot: { mode: 'on', fullPage: false },
  },
});
