import { resolve } from 'node:path';

// Tillerly Desktop's own end-to-end specs: the application driven through Electron against the
// fake control plane, with no API, no database and no browser of the machine's. They run here
// (npm run e2e:desktop) and in the public copy, where the API is not.

// The Runner's package, whose bundle the specs start (built by global-setup.ts).
export const RUNNER_ROOT = resolve(__dirname, '..');
// The application's main process in the Runner's bundle, started by its path, never imported.
export const APP_MAIN = resolve(RUNNER_ROOT, 'bundle', 'app', 'main.js');
// The Runner the application drives instead of the Runner's command: it touches neither launchd nor
// systemd nor the machine's own Runner (fake-runner.mts).
export const FAKE_RUNNER = resolve(__dirname, 'support', 'fake-runner.mts');
// The fake control plane's package, started as a contributor starts it (npm run fake).
export const FAKE_DIR = resolve(RUNNER_ROOT, '..', 'fake-control-plane');
// Where the specs write their results, videos and report: never committed.
export const RESULTS_DIR = resolve(__dirname, '.results');

// The dashboard's origin in the application's window (D180), and This machine's, a file.
export const DASHBOARD_ORIGIN = 'tillerly-app://dashboard';
export const THIS_MACHINE_SCHEME = 'file:';
// The dashboard's window (DASHBOARD_WINDOW_SIZE of the application), filmed at its own size.
export const DASHBOARD_VIDEO_SIZE = { width: 1280, height: 800 } as const;
// Electron's own keychain stands in for the system's: the application under test never touches the
// machine's Keychain (D180).
export const MOCK_KEYCHAIN = '--use-mock-keychain';

// The version the local feed of updates says, newer than any the repository builds and than Electron's
// own, which an application not installed says as its version: offered, never downloaded.
export const FEED_LATEST = '99.0.0';
// The fake control plane, its pairing, its approval and the service's start take a few seconds each.
export const STARTED_MS = 30_000;
export const PAIRED_MS = 30_000;
// One test: the application started, signed in, paired.
export const TEST_MS = 4 * 60_000;
