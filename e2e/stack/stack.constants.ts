import { resolve } from 'node:path';

// The repository, and what the stack of the end-to-end tests builds and keeps there (git ignores
// .stack/): the API compiled, the dashboard and the control panel built, the API's data directory, the
// processes' logs.
export const ROOT = resolve(__dirname, '..', '..');
export const STACK_DIR = resolve(__dirname, '..', '.stack');
export const API_DIR = resolve(ROOT, 'apps', 'api');
export const WEB_DIR = resolve(ROOT, 'apps', 'web');
export const ADMIN_DIR = resolve(ROOT, 'apps', 'admin');
export const RUNNER_DIR = resolve(ROOT, 'apps', 'runner');

// The ports of the stack: never npm run dev's 4100, 5173 and 5174, so that both run at once (D131). The
// control panel's is behind the dashboard's, which forwards /admin to it (D178): a test opens it at the
// dashboard's origin, as a person does.
export const PORTS = { api: 4191, dashboard: 4192, vendors: 4193, admin: 4194 } as const;

export const DASHBOARD_URL = `http://localhost:${PORTS.dashboard}`;
// The control panel's own server, which the stack waits for before the first test.
export const ADMIN_URL = `http://127.0.0.1:${PORTS.admin}/admin/`;
export const API_URL = `http://127.0.0.1:${PORTS.api}`;
export const VENDORS_URL = `http://127.0.0.1:${PORTS.vendors}`;

// Development's Mailpit (compose.yaml), which the stack's API sends its emails to and the specs
// read the codes from: SMTP, and its API (GET /api/v1/search, /api/v1/message/:id).
export const MAILPIT = {
  smtpUrl: 'smtp://127.0.0.1:1025',
  apiUrl: 'http://127.0.0.1:8025/api/v1',
} as const;

// The database of the stack, made again from the migrations at every run, on compose.yaml's server.
export const E2E_DATABASE = 'tillerly_e2e';

// The member the development seed signs in (D115): a password of the tests, no secret.
export const DEVELOPER = {
  email: 'developer@localhost',
  password: 'e2e-password-not-a-secret',
} as const;

// The variable the test workers read the platform's token of the run from (global-setup.ts): a token
// made for the run, no secret, as nothing of the stack is.
export const PLATFORM_TOKEN_VARIABLE = 'TILLERLY_E2E_PLATFORM_TOKEN';
// The variable the API's key of the run tokens reaches the test workers by (D194): a spec seeds a
// session running as its Runner's hello reports it, with the hash of its run token.
export const TOKEN_KEY_VARIABLE = 'TILLERLY_E2E_TOKEN_KEY';

// How long the stack may take to answer once started: the API migrates nothing, the dashboard and the
// control panel are built.
export const START_TIMEOUT_MS = 60_000;

// The size every test is filmed at: Desktop Chrome's viewport, so that a frame is the page as the
// person sees it, legible, never Playwright's default scaled down to 800 px.
export const VIDEO_SIZE = { width: 1280, height: 720 } as const;
