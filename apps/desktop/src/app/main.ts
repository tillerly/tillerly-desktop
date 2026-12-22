// Tillerly Desktop's main process, Electron's entry (D157, D180).
//
// The scheme registered, the app's name, one instance per data folder, the links before it is
// ready, the Nest context and its close on quit; on Linux, given `--runner-service` or
// `--api-service`, only the parent of a service.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { app, protocol } from 'electron';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ErrorUtils } from '../common/utils/error.utils';
import { resolveDataDir } from '../config/environment';
import { RunnerConsoleLogger } from '../common/runner-console.logger';
import { API_SERVICE, RUNNER_SERVICES } from '../service/service.constants';
import { DASHBOARD_PRIVILEGES, DASHBOARD_SCHEME } from './dashboard/dashboard.constants';
import {
  APP_ELECTRON_DIR,
  APP_NAME,
  APP_VARIABLES,
  OUTSIDE_LINK_PREFIX,
} from './runner-app.constants';
import { RunnerAppModule } from './runner-app.module';
import type { ServiceIdentity } from '../service/service.interface';
import type { AppStartFacts } from './runner-app.interface';
import type { AppOptions } from './runner-app.types';
import { appOptionsSchema } from './runner-app.validators';
import { AppRuntimeUtils } from './utils/app-runtime.utils';
import { TestRunnerUtils } from './utils/test-runner.utils';

// Tillerly Desktop's main process (D157, D180), which Electron runs, bundled into the folder of the
// application's bundles beside the Runner's (D200): the Runner it pairs, and its services, its own
// binary as Node on bundle/runner/main.js and bundle/desktop/api-service.js. On Linux the service
// runs the AppImage with --runner-service or --api-service: then it is no application — no window, no
// lock, no Nest —, only the parent of that service's program, ending with it. One per data folder: run
// again, it brings the running one's window forward — and gives it its --url and its link — and
// quits. Its environment is read here, once: the services it writes and the Runner it pairs get a few
// of its variables (CHILD_VARIABLES), its login agent records some of them; in development
// TILLERLY_DASHBOARD_SERVER names the dashboard's Vite. Quitting closes its application, never the
// Runner nor the API, which their services run.

const runtimes = new AppRuntimeUtils();
const testRunners = new TestRunnerUtils();

// Bundled, this code is in the bundles' desktop/ folder: the folder of the bundles is its parent.
const startFacts = (): AppStartFacts => ({
  execPath: process.execPath,
  bundleDir: join(__dirname, '..'),
  environment: process.env,
});

// A service's program: the Runner, or the API's supervisor, run as Node by this binary, its
// signals passed on, its exit this one's.
const runService = (identity: ServiceIdentity): void => {
  const command = runtimes.serviceChildOf(startFacts(), identity);
  const child = spawn(command.file, command.args, { env: command.env, stdio: 'inherit' });
  (['SIGTERM', 'SIGINT', 'SIGHUP'] as const).forEach((signal) =>
    process.on(signal, () => child.kill(signal)),
  );
  child.on('exit', (code) => app.exit(code ?? 1));
};

// A link of tillerly:// macOS gives before the application is ready: kept for its start.
const linksBeforeReady: string[] = [];
const keepLink = (event: Electron.Event, link: string): void => {
  event.preventDefault();
  linksBeforeReady.push(link);
};

// Before Electron is ready, as it must be: the application's name — its menu's, and its keychain
// item's, "Tillerly Safe Storage", which safeStorage names after it (D180) —, the links macOS gives
// early, and the dashboard's scheme, secure and standard, the page's fetch, its answers streamed.
const prepare = (): void => {
  app.setName(APP_NAME);
  app.on('open-url', keepLink);
  protocol.registerSchemesAsPrivileged([
    { scheme: DASHBOARD_SCHEME, privileges: DASHBOARD_PRIVILEGES },
  ]);
};

// An option of development's and the tests', never taken by an application installed.
const uninstalledOptionOf = (given: string | boolean | undefined): string | null =>
  typeof given === 'string' && !app.isPackaged ? given : null;

const numberOf = (given: string | null): number | null => (given === null ? null : Number(given));

// Its Intel build under Rosetta on Apple silicon (D233), as Electron says it; or, not installed,
// --translated, so that the tests see what such a start asks.
const translatedOf = (given: boolean): boolean =>
  app.runningUnderARM64Translation || (given && !app.isPackaged);

// Started at login: by --login (the launchd agent and the autostart entry), or, installed on macOS,
// by Electron's own login item, which passes no argument.
const openedAtLogin = (given: boolean): boolean =>
  given || (app.isPackaged && app.getLoginItemSettings().wasOpenedAtLogin === true);

const optionsOf = (): AppOptions => {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(1),
    strict: false,
    allowPositionals: true,
    options: {
      url: { type: 'string' },
      login: { type: 'boolean' },
      'update-feed': { type: 'string' },
      'repair-after': { type: 'string' },
      translated: { type: 'boolean' },
    },
  });
  const facts = startFacts();
  return appOptionsSchema.parse({
    url: typeof values.url === 'string' ? values.url : null,
    login: openedAtLogin(values.login === true),
    packaged: app.isPackaged,
    node: facts.execPath,
    bundleDir: facts.bundleDir,
    testRunner: testRunners.programOf({ packaged: app.isPackaged, environment: process.env }),
    // A feed of its own, and how long a silent Runner waits for its repair.
    updateFeed: uninstalledOptionOf(values['update-feed']),
    repairAfterMs: numberOf(uninstalledOptionOf(values['repair-after'])),
    translated: translatedOf(values.translated === true),
    dashboardServer: process.env[APP_VARIABLES.dashboardServer] ?? null,
    // Linux's desktop entry gives it as an argument (%u).
    link: positionals.find((given) => given.startsWith(OUTSIDE_LINK_PREFIX)) ?? null,
  });
};

// The link the application was opened with: macOS's, else the argument's.
const withEarlyLink = (options: AppOptions): AppOptions =>
  appOptionsSchema.parse({
    url: options.url,
    login: options.login,
    packaged: options.packaged,
    node: options.node,
    bundleDir: options.bundleDir,
    testRunner: options.testRunner,
    updateFeed: options.updateFeed,
    repairAfterMs: options.repairAfterMs,
    translated: options.translated,
    dashboardServer: options.dashboardServer,
    link: linksBeforeReady.at(-1) ?? options.link,
  });

const fail = (error: unknown): void => {
  new Logger('RunnerApp').error(new ErrorUtils().messageOf(error));
  app.exit(1);
};

const start = async (options: AppOptions): Promise<void> => {
  const context = await NestFactory.createApplicationContext(
    RunnerAppModule.startedWith(options, process.env),
    {
      logger: new RunnerConsoleLogger({ colors: false }),
    },
  );
  let closing = false;
  app.on('before-quit', (event) => {
    if (closing) {
      return;
    }
    closing = true;
    event.preventDefault();
    void context.close().finally(() => app.exit(0));
  });
  app.removeListener('open-url', keepLink);
  new Logger('RunnerApp').log('Tillerly Desktop started');
};

// Electron's folder, and so its lock of one instance, in the data folder rather than the system's
// folder of the user (~/Library/Application Support on macOS, which HOME does not move): one app per
// data folder — one per user, who has one —, so that an app on another data folder, the end-to-end
// tests', is not taken for the member's and does not hand it its --url.
const keepElectronIn = (dataDir: string): void => {
  const folder = join(dataDir, APP_ELECTRON_DIR);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  app.setPath('userData', folder);
};

// The one instance is told what a later start was given: --url, its control plane from then on,
// and the link it was opened with.
const run = (options: AppOptions): void => {
  keepElectronIn(resolveDataDir());
  if (!app.requestSingleInstanceLock({ url: options.url, link: options.link })) {
    app.quit();
    return;
  }
  app
    .whenReady()
    .then(() => start(withEarlyLink(options)))
    .catch(fail);
};

// The application, or, given --runner-service or --api-service by a service on Linux, only the parent
// of the Runner or of the API's service.
const startApplication = (): void => {
  try {
    prepare();
    run(optionsOf());
  } catch (error) {
    fail(error);
  }
};

const SERVICES = [RUNNER_SERVICES.application, API_SERVICE];
const service = SERVICES.find((identity) => process.argv.includes(identity.appImageFlag));
const startOf = (found: ServiceIdentity | undefined): (() => void) =>
  found === undefined ? startApplication : () => runService(found);
startOf(service)();
