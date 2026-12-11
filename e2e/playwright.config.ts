import { defineConfig, devices } from '@playwright/test';
import { DASHBOARD_URL, VIDEO_SIZE } from './stack/stack.constants';

// The end-to-end tests (D131): the API and the dashboard started whole on their own database and
// ports by the global setup, the vendors faked, Chromium driving the dashboard as a person would.
// npm run e2e, apart from npm run verify; required before a change that touches a page or a flow
// they cover is done (CLAUDE.md §4).
export default defineConfig({
  testDir: './tests',
  globalSetup: './stack/global-setup.ts',
  // One stack, one database: the tests share them, each on data of its own (its repository, its
  // ticket), and run one file at a time.
  workers: 1,
  fullyParallel: false,
  // A loop of the API ticks every two minutes: a test that waits for one has room for it.
  timeout: 4 * 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: '.stack/report', open: 'never' }]],
  outputDir: '.stack/results',
  use: {
    baseURL: DASHBOARD_URL,
    trace: 'retain-on-failure',
    // Every test filmed, passed or failed, at the viewport's size: its video is watched against the
    // design and what the flow must do before the change is done (standards-review, "Watch the
    // videos"). They land beside its results, `.stack/results/<test>/video.webm`, and in the report.
    // A video lags the page and loses its last moments when the test ends: the screenshot taken as
    // it ends (`test-finished-1.png`) is the end state the test asserted.
    video: { mode: 'on', size: VIDEO_SIZE },
    screenshot: { mode: 'on', fullPage: false },
  },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
});
