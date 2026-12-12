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
import { RunnerConsoleLogger } from '../runner/runner-console.logger';
import { API_SERVICE, RUNNER_SERVICES } from '../service/service.constants';
import { DASHBOARD_PRIVILEGES, DASHBOARD_SCHEME } from './dashboard/dashboard.constants';
import {
  APP_ELECTRON_DIR,
  APP_NAME,
  APP_VARIABLES,
  OUTSIDE_LINK_PREFIX,
} from './runner-app.constants';
import { RunnerAppModule } from './runner-app.module';
import type { AppStartFacts } from './runner-app.interface';
import type { AppOptions } from './runner-app.types';
import { appOptionsSchema } from './runner-app.validators';
import { AppRuntimeUtils } from './utils/app-runtime.utils';

// Tillerly Desktop's main process (D157, D180), which Electron runs: installed, its Runner its
// own binary as Node on its asar's; started by tillerly-runner app (commands/) from npm's Node or the
// repository, the Runner that command names (TILLERLY_RUNNER_NODE, TILLERLY_RUNNER_SCRIPT), its output
// in <dataDir>/runner/app.log. On Linux the service runs the AppImage with --runner-service: then
// it is no application — no window, no lock, no Nest —, only the Runner's parent, ending with it. One per data folder: run again, it
// brings the running one's window forward — and gives it its --url and its link — and quits. Its
// environment is read here, once: the Runner's commands it runs get a few of its variables
// (CHILD_VARIABLES), its login agent records some of them; in development TILLERLY_DASHBOARD_SERVER names
// the dashboard's Vite. Quitting closes its application, never the Runner, which its service runs.

const runtimes = new AppRuntimeUtils();

const startFacts = (): AppStartFacts => ({
  packaged: app.isPackaged,
  execPath: process.execPath,
  resourcesPath: process.resourcesPath,
  environment: process.env,
});

// A service's program: the Runner, or the API's service, run as Node by this binary, its
// signals passed on, its exit this one's.
const runService = (serviceArguments: readonly string[]): void => {
  const command = runtimes.serviceChildOf(startFacts(), serviceArguments);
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

const feedOf = (given: string | boolean | undefined): string | null =>
  typeof given === 'string' && !app.isPackaged ? given : null;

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
    },
  });
  const runner = runtimes.runnerOf(startFacts());
  return appOptionsSchema.parse({
    url: typeof values.url === 'string' ? values.url : null,
    login: openedAtLogin(values.login === true),
    packaged: app.isPackaged,
    node: runner.node,
    script: runner.script,
    // A feed of its own: development's and the tests', never an application installed's.
    updateFeed: feedOf(values['update-feed']),
    dashboardServer: process.env[APP_VARIABLES.dashboardServer] ?? null,
    // Linux's desktop entry gives it as an argument (tillerly-runner app %u).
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
    script: options.script,
    updateFeed: options.updateFeed,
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
const modes: Readonly<Record<`${boolean}`, () => void>> = {
  true: () => runService(service?.arguments ?? []),
  false: startApplication,
};
modes[`${service !== undefined}`]();
