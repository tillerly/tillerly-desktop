import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { startVendors } from '../vendors/vendors.server';
import { dropDatabase, e2eDatabaseUrl, recreateDatabase } from './database';
import { runStep, startProcess, stopProcess, waitForUrl } from './processes';
import {
  ADMIN_DIR,
  ADMIN_URL,
  API_DIR,
  API_URL,
  DASHBOARD_URL,
  DEVELOPER,
  MAILPIT,
  PLATFORM_TOKEN_VARIABLE,
  TOKEN_KEY_VARIABLE,
  PORTS,
  ROOT,
  STACK_DIR,
  VENDORS_URL,
  WEB_DIR,
} from './stack.constants';
import { ANTHROPIC_PATH } from '../vendors/vendors.constants';

const NODE = process.execPath;
const TSC = resolve(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
const PRISMA = resolve(ROOT, 'node_modules', 'prisma', 'build', 'index.js');
const VITE = resolve(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
// npm, as the shell finds it: each package's bundle is its own script (D200).
const NPM = 'npm';

// The API compiled to .stack/api/dist, beside links to its prompts and its sources (its providers'
// fragments): it finds them two folders up from its config, as it does from apps/api/dist, and no apps/api/.env there — its environment is the one
// given below, never the service's.
const API_OUT = resolve(STACK_DIR, 'api');
const WEB_OUT = resolve(STACK_DIR, 'web');
const ADMIN_OUT = resolve(STACK_DIR, 'admin');
const DATA_DIR = resolve(STACK_DIR, 'data');

const build = (): void => {
  rmSync(STACK_DIR, { recursive: true, force: true });
  mkdirSync(API_OUT, { recursive: true });
  // Tillerly Desktop bundled (D200): the Runner built — its protocol, which the API requires from
  // apps/runner/dist — and its bundle, the desktop's main process, the confirmation's window and the
  // dashboard (bundle/desktop, bundle/window, bundle/dashboard), which the specs through Electron
  // start (D157). The builds are incremental, and the Runner's the same as npm run dev's.
  runStep('desktop-bundle', NPM, ['run', 'bundle', '-w', '@tillerly/desktop'], ROOT);
  // The API as the installer carries it (bundle/api, about 9 s), which the local stack starts
  // (support/local-stack.ts): its bundle, the protocol bundled in by its alias, its staged packages.
  runStep('api-staged', NPM, ['run', 'bundle:api', '-w', '@tillerly/desktop'], ROOT);
  runStep(
    'api-build',
    NODE,
    [
      TSC,
      '-p',
      'tsconfig.build.json',
      '--outDir',
      resolve(API_OUT, 'dist'),
      '--tsBuildInfoFile',
      resolve(API_OUT, 'dist', 'build.tsbuildinfo'),
    ],
    API_DIR,
  );
  symlinkSync(resolve(API_DIR, 'prompts'), resolve(API_OUT, 'prompts'));
  // The providers' fragments of the prompts are read from their sources (API_PATHS).
  symlinkSync(resolve(API_DIR, 'src'), resolve(API_OUT, 'src'));
  runStep(
    'web-build',
    NODE,
    [VITE, 'build', '--outDir', WEB_OUT, '--emptyOutDir', '--logLevel', 'warn'],
    WEB_DIR,
  );
  // The control panel (D178), built at its base, /admin/, and served behind the dashboard's preview.
  runStep(
    'admin-build',
    NODE,
    [VITE, 'build', '--outDir', ADMIN_OUT, '--emptyOutDir', '--logLevel', 'warn'],
    ADMIN_DIR,
  );
};

// The platform's token of the run (D114), made once: the API's, and the tests' that make a super admin
// from the server, through the environment the test workers inherit — never written or printed.
const platformToken = randomBytes(32).toString('base64');
process.env[PLATFORM_TOKEN_VARIABLE] = platformToken;

// The key of the run's tokens (D113), made once: the API's, and the tests' that seed a session its
// Runner reports with the hash of its run token (D194), through the environment the test workers
// inherit — never written or printed.
const tokenKey = randomBytes(32).toString('base64');
process.env[TOKEN_KEY_VARIABLE] = tokenKey;

// The API's environment: development, its own keys made for the run, the seeded member's password of
// the tests, the stack's database, ports and data directory, and development's Mailpit.
const apiEnvironment = (): NodeJS.ProcessEnv => ({
  TILLERLY_ENV: 'development',
  TILLERLY_PORT: String(PORTS.api),
  TILLERLY_DASHBOARD_PORT: String(PORTS.dashboard),
  TILLERLY_DATA_DIR: DATA_DIR,
  TILLERLY_TOKEN_KEY: tokenKey,
  TILLERLY_PLATFORM_TOKEN: platformToken,
  TILLERLY_DEV_PASSWORD: DEVELOPER.password,
  TILLERLY_DEV_USER_EMAIL: DEVELOPER.email,
  DATABASE_URL: e2eDatabaseUrl(),
  // Development's Mailpit (compose.yaml): each spec reads the codes sent to recipients of its own.
  TILLERLY_SMTP_URL: MAILPIT.smtpUrl,
  // A harness's API key is tested against the fake vendors' Anthropic (D216), never the real one.
  TILLERLY_HARNESS_API_URL: `${VENDORS_URL}${ANTHROPIC_PATH}`,
});

// The whole stack, started before the first test; what it returns stops it after the last.
export default async function globalSetup(): Promise<() => Promise<void>> {
  // First of all, before the minutes of the build: from here the vendors' port is held, and a second
  // run finds it taken (scripts/check-e2e-ports.mjs) before it empties this one's database.
  const vendors = await startVendors(PORTS.vendors);
  await recreateDatabase();
  runStep('migrate', NODE, [PRISMA, 'migrate', 'deploy'], API_DIR, {
    DATABASE_URL: e2eDatabaseUrl(),
  });
  build();
  const api = startProcess(
    'api',
    NODE,
    [resolve(API_OUT, 'dist', 'main.js')],
    API_OUT,
    apiEnvironment(),
  );
  const admin = startProcess('admin', NODE, [VITE, 'preview', '--outDir', ADMIN_OUT], ADMIN_DIR, {
    TILLERLY_ADMIN_PORT: String(PORTS.admin),
  });
  // The dashboard's preview forwards /api to the stack's API and /admin to the panel's preview.
  const dashboard = startProcess(
    'dashboard',
    NODE,
    [VITE, 'preview', '--outDir', WEB_OUT],
    WEB_DIR,
    {
      TILLERLY_PORT: String(PORTS.api),
      TILLERLY_DASHBOARD_PORT: String(PORTS.dashboard),
      TILLERLY_ADMIN_PORT: String(PORTS.admin),
    },
  );
  await waitForUrl('api', `${API_URL}/api/health`, api);
  await waitForUrl('admin', ADMIN_URL, admin);
  await waitForUrl('dashboard', DASHBOARD_URL, dashboard);
  return async () => {
    await Promise.all([
      stopProcess(api),
      stopProcess(admin),
      stopProcess(dashboard),
      vendors.close(),
    ]);
    await dropDatabase();
  };
}
