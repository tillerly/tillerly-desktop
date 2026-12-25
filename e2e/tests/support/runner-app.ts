import {
  _electron,
  type ElectronApplication,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { DEVELOPER, ROOT, VENDORS_URL } from '../../stack/stack.constants';
import { UPDATES_PATH } from '../../vendors/vendors.constants';
import type {
  AppLook,
  AskedQuestion,
  ConfirmationAskedOfMachine,
  FakeRunnerConfirmations,
  FakeRunnerCommand,
  FakeRunnerSession,
  FakeRunnerState,
  ShownNotification,
} from './support.interface';
import type { SystemTheme } from './support.types';

// Tillerly Desktop as its bundles hold it (D157, D200): its main process in the desktop's bundle,
// which the stack builds (global-setup.ts) — started by its path, never imported (D131) —, driving the
// fake Runner of e2e/vendors instead of the Runner and the services of the machine (TILLERLY_TEST_RUNNER_*,
// honoured by an application not installed). Started as its package's folder, as `npm run app` starts
// it (`electron .`, its `main` the bundle's main.js): so Electron reads its package.json and the
// application has its version — given the main.js file, Electron answers its own, "0.0" on Linux,
// which electron-updater refuses, ending the start before a window.
const APP_FOLDER = resolve(ROOT, 'apps', 'desktop');
// The fake Runner, beside the other stand-ins of e2e/vendors, started by its path.
const FAKE_RUNNER = resolve(ROOT, 'e2e', 'vendors', 'fake-runner.mts');
// Electron's binary, which a person's second start runs as the first did.
const ELECTRON = createRequire(resolve(ROOT, 'package.json'))('electron') as string;
// The feed of Tillerly Desktop's updates the app reads (--update-feed): the fake vendors'.
const UPDATE_FEED = `${VENDORS_URL}${UPDATES_PATH}`;
// How long the application waits for a silent Runner before it repairs it, its own (readiness.constants.ts).
const REPAIR_AFTER_MS = 60_000;
const COMMAND_MS = 30_000;
// The Runner app and Tillerly Desktop as the specs drive them through Electron (D157, D180):
// started on a home of the test's own over the fake Runner, their windows and the sizes of their
// videos, a paired Runner seeded, the app's command typed, and what the application asked, opened
// and notified, read from its stubs.
//
// A Machine confirmation's own size (WINDOW_SIZE of the app): its video is the window as the member sees it.
export const APP_VIDEO_SIZE = { width: 680, height: 560 } as const;
// The dashboard's window (DASHBOARD_WINDOW_SIZE of the app, D180).
export const DASHBOARD_VIDEO_SIZE = { width: 1280, height: 800 } as const;
// Electron's own keychain stands in for the system's (Chromium's switch): the safeStorage of the
// application under test never touches the member's Keychain (D180).
const MOCK_KEYCHAIN = '--use-mock-keychain';
// The end-to-end tests' keychain, in the test's home and empty, named to an app with another control
// plane: it keeps the desktop sign-in as a machine with a keyring does, whatever the machine — the
// Linux runner of CI has none, and an app there would keep the token in memory and open This machine
// at each start. An application not installed alone honours it (TestKeychain).
const testKeychainOf = (home: string): string => join(home, 'test-keychain.json');
// The dashboard's origin in the application's window (D180), and a Machine confirmation's, a file.
export const DASHBOARD_ORIGIN = 'tillerly-app://dashboard';

// The version of the Tillerly Desktop under test, its package's: the one a release's tag names
// (D181) and the one the application tells the API it is.
export const DESKTOP_VERSION = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(join(ROOT, 'apps', 'desktop', 'package.json'), 'utf8'))).version;
const CONFIRMATION_SCHEME = 'file:';

// Playwright's own default for a window's theme, named: the specs film the app light unless a test
// lets the system's theme reach it.
const FILMED_THEME = 'light';

// The app started on a home and a data folder of the test's, so that its login agent and launchers
// are written there, never in the member's; its control plane the stack's API; its feed of updates
// the fake vendors' one; the Node that runs its Runner the one given — the test's own, or the one of
// nodeWithFakeNpm. Filmed into the test's folder, at the size and in the theme of its look; started
// with the options given besides. Its display is the machine's: on Linux the X server xvfb-run gives
// the tests (DISPLAY, XAUTHORITY), on macOS none, where the two are left empty and read by nobody.
const launchOf = (
  home: string,
  controlPlane: string,
  node: string,
  look: AppLook,
  options: readonly string[] = [],
): Promise<ElectronApplication> =>
  _electron.launch({
    args: [APP_FOLDER, '--url', controlPlane, '--update-feed', UPDATE_FEED, MOCK_KEYCHAIN].concat(
      options,
    ),
    env: {
      PATH: process.env.PATH ?? '',
      HOME: home,
      LANG: 'en_US.UTF-8',
      TILLERLY_DATA_DIR: dataDirOf(home),
      TILLERLY_TEST_RUNNER_NODE: node,
      TILLERLY_TEST_RUNNER_SCRIPT: FAKE_RUNNER,
      TILLERLY_TEST_KEYCHAIN: testKeychainOf(home),
      DISPLAY: process.env.DISPLAY ?? '',
      XAUTHORITY: process.env.XAUTHORITY ?? '',
    },
    recordVideo: { dir: test.info().outputDir, size: look.video },
    colorScheme: look.colorScheme,
  });

// The app as most specs start it: filmed light, at the dashboard's size or the one given.
export const launchRunnerApp = (
  home: string,
  controlPlane: string,
  node: string,
  video: { width: number; height: number } = DASHBOARD_VIDEO_SIZE,
): Promise<ElectronApplication> =>
  launchOf(home, controlPlane, node, { video, colorScheme: FILMED_THEME });

// The app as its Intel build starts on Apple silicon, under Rosetta (D233): --translated, which only an
// application not installed takes.
export const launchTranslated = (
  home: string,
  controlPlane: string,
): Promise<ElectronApplication> =>
  launchOf(
    home,
    controlPlane,
    process.execPath,
    { video: DASHBOARD_VIDEO_SIZE, colorScheme: FILMED_THEME },
    ['--translated'],
  );

// The app with no theme of Playwright's: its windows follow the system's, which setSystemTheme sets.
export const launchFollowingSystem = (
  home: string,
  controlPlane: string,
): Promise<ElectronApplication> =>
  launchOf(home, controlPlane, process.execPath, { video: APP_VIDEO_SIZE, colorScheme: null });

// The app started on this machine's API: no --url, its data folder the local stack's application's
// folder, where the API's service keeps endpoint.json; the local secret read from the end-to-end
// tests' keychain, never the member's — an application not installed honours it. Filmed at the
// dashboard's window's size, on the machine's display as launchOf's. A Runner silent for a minute is
// repaired (D205), or for as long as given.
export const launchOnThisMachine = (
  home: string,
  testKeychain: string,
  repairAfterMs: number = REPAIR_AFTER_MS,
): Promise<ElectronApplication> =>
  _electron.launch({
    args: [
      APP_FOLDER,
      '--update-feed',
      UPDATE_FEED,
      '--repair-after',
      `${repairAfterMs}`,
      MOCK_KEYCHAIN,
    ],
    env: {
      PATH: process.env.PATH ?? '',
      HOME: home,
      LANG: 'en_US.UTF-8',
      TILLERLY_DATA_DIR: dataDirOf(home),
      TILLERLY_TEST_RUNNER_NODE: process.execPath,
      TILLERLY_TEST_RUNNER_SCRIPT: FAKE_RUNNER,
      TILLERLY_TEST_KEYCHAIN: testKeychain,
      DISPLAY: process.env.DISPLAY ?? '',
      XAUTHORITY: process.env.XAUTHORITY ?? '',
    },
    recordVideo: { dir: test.info().outputDir, size: DASHBOARD_VIDEO_SIZE },
  });

// The dashboard's window (D180): the application's first, opened at a person's start.
export const dashboardOf = async (app: ElectronApplication): Promise<Page> => {
  const window = await app.firstWindow();
  await window.waitForURL(`${DASHBOARD_ORIGIN}/**`);
  return window;
};

// The member signs in, in the application's window, as they do in a browser.
export const signInInApp = async (dashboard: Page): Promise<void> => {
  await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
  await dashboard.getByRole('textbox', { name: 'Email' }).fill(DEVELOPER.email);
  await dashboard.getByRole('textbox', { name: 'Password' }).fill(DEVELOPER.password);
  await dashboard.getByRole('button', { name: 'Sign in' }).click();
  await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/**/work`);
};

// Settings › This machine in the dashboard's window (D206), once the person is signed in there.
export const machineOf = async (app: ElectronApplication): Promise<Page> => {
  const dashboard = await dashboardOf(app);
  await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/t/**`, { timeout: COMMAND_MS });
  await dashboard.goto(`${DASHBOARD_ORIGIN}/settings/runner`);
  await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/t/**/settings/runner`);
  return dashboard;
};

// Where the machine is, as the head of its page says it: announced, so a status.
export const machineStateOf = (page: Page): Locator =>
  page.getByRole('main').getByRole('status').getByRole('heading', { level: 2 });

// The window of a Machine confirmation (D160), which the application opens by itself.
export const confirmationOf = async (app: ElectronApplication): Promise<Page> => {
  const isIts = (window: Page): boolean => window.url().startsWith(CONFIRMATION_SCHEME);
  await expect.poll(() => app.windows().some(isIts), { timeout: COMMAND_MS }).toBe(true);
  const window = app.windows().find(isIts) as Page;
  await window.waitForLoadState('domcontentloaded');
  return window;
};

// The windows of a Machine confirmation open now.
export const confirmationWindowsOf = (app: ElectronApplication): Promise<number> =>
  app.evaluate(
    ({ BrowserWindow }, scheme) =>
      BrowserWindow.getAllWindows().filter((window) =>
        window.webContents.getURL().startsWith(scheme),
      ).length,
    CONFIRMATION_SCHEME,
  );

// The window of a Machine confirmation closed as its own close button closes it, the job still asking.
export const closeConfirmationWindows = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }, scheme) => {
    BrowserWindow.getAllWindows()
      .filter((window) => window.webContents.getURL().startsWith(scheme))
      .forEach((window) => window.close());
  }, CONFIRMATION_SCHEME);

// The person back on the dashboard's window: a Machine confirmation's window open falls behind it.
export const focusDashboard = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }, scheme) => {
    BrowserWindow.getAllWindows()
      .find((window) => !window.webContents.getURL().startsWith(scheme))
      ?.focus();
  }, CONFIRMATION_SCHEME);

export const dataDirOf = (home: string): string => join(home, 'data');

// The environment of a command typed in the test's home: its data folder, never the member's; and the
// machine's display, which an Electron started again needs on Linux (launchOf's).
const environmentOf = (home: string): NodeJS.ProcessEnv => ({
  PATH: process.env.PATH ?? '',
  HOME: home,
  LANG: 'en_US.UTF-8',
  TILLERLY_DATA_DIR: dataDirOf(home),
  DISPLAY: process.env.DISPLAY ?? '',
  XAUTHORITY: process.env.XAUTHORITY ?? '',
});

// A machine paired already, its service installed and its Runner online: the fake Runner's credentials
// and its service's command, as a pairing leaves them.
export const seedPairedRunner = (home: string, controlPlane: string): void => {
  mkdirSync(join(dataDirOf(home), 'runner'), { recursive: true, mode: 0o700 });
  writeFileSync(
    join(dataDirOf(home), 'runner', 'credentials.json'),
    JSON.stringify({ url: controlPlane, token: 'e2e-runner-token' }),
    { mode: 0o600 },
  );
  execFileSync(process.execPath, [FAKE_RUNNER, 'service', 'install'], {
    env: environmentOf(home),
    timeout: COMMAND_MS,
  });
};

// The test's home removed. Electron keeps its folder in the data folder (APP_ELECTRON_DIR), so in the
// home: an app that quits — the one an update started again, told to stop a moment before — may still
// write there, and the removal tries again while it does.
const REMOVAL_TRIES = { maxRetries: 20, retryDelay: 100 } as const;
export const removeHome = (home: string): void =>
  rmSync(home, {
    recursive: true,
    force: true,
    maxRetries: REMOVAL_TRIES.maxRetries,
    retryDelay: REMOVAL_TRIES.retryDelay,
  });

// Tillerly Desktop started again with --url <control plane> while it runs, as a person starts it a
// second time: Electron on the same main process, which finds the app there, tells it and quits.
export const startAgain = async (home: string, controlPlane: string): Promise<void> => {
  await promisify(execFile)(ELECTRON, [APP_FOLDER, '--url', controlPlane, MOCK_KEYCHAIN], {
    env: environmentOf(home),
    timeout: COMMAND_MS,
  });
};

// How many Electron the second start started for that control plane are still there: none once it
// told the running app and quit.
export const appsGiven = (controlPlane: string): number => {
  try {
    return execFileSync('pgrep', ['-f', '--', `--url ${controlPlane}`], { encoding: 'utf8' })
      .split('\n')
      .filter((line) => line.trim() !== '').length;
  } catch {
    // pgrep found none.
    return 0;
  }
};

// Whatever Electron the command started for that control plane, were it still there: only a process
// whose arguments hold the test's own address, never another app.
export const stopAppsGiven = (controlPlane: string): void => {
  try {
    execFileSync('pkill', ['-f', '--', `--url ${controlPlane}`]);
  } catch {
    // None left: pkill found no process.
  }
};

// The system's theme as Electron gives it to every window of the app (prefers-color-scheme), set in
// its main process as the person's system would.
export const setSystemTheme = (app: ElectronApplication, theme: SystemTheme): Promise<void> =>
  app.evaluate(({ nativeTheme }, source) => {
    nativeTheme.themeSource = source;
  }, theme);

// The desktop's edges the test cannot drive, replaced in the app's main process: the browser it opens
// (the links kept for the test), the file the system opens — the logs, kept and answered as the test says,
// never opened on the machine running the tests —, and the questions it asks (kept, and confirmed).
export const stubDesktop = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ dialog, shell, Notification }) => {
    const kept = globalThis as unknown as {
      opened: string[];
      openedPaths: string[];
      openPathSays: string;
      asked: AskedQuestion[];
      notified: ShownNotification[];
      answer: number;
    };
    kept.opened = [];
    kept.openedPaths = [];
    kept.openPathSays = '';
    kept.asked = [];
    kept.notified = [];
    kept.answer = 1;
    shell.openPath = (path: string) => {
      kept.openedPaths.push(path);
      return Promise.resolve(kept.openPathSays);
    };
    // The system's notifications (D158), kept instead of shown: every system has them here.
    Notification.isSupported = () => true;
    Notification.prototype.show = function (this: ShownNotification) {
      kept.notified.push({ title: this.title, body: this.body });
    };
    shell.openExternal = (url: string) => {
      kept.opened.push(url);
      return Promise.resolve();
    };
    dialog.showMessageBox = (...args: unknown[]) => {
      const options = args.at(-1) as { message: string; detail?: string };
      kept.asked.push({ title: options.message, detail: options.detail ?? '' });
      return Promise.resolve({ response: kept.answer, checkboxChecked: false });
    };
  });

// The answer the system's dialogs give from now on: confirmed (1), or its cancel (0).
export const answerQuestions = (app: ElectronApplication, confirmed: boolean): Promise<void> =>
  app.evaluate((_electron, answer) => {
    (globalThis as unknown as { answer: number }).answer = answer;
  }, Number(confirmed));

// What the system answers when it is asked to open a file from now on: nothing once it opened it, else
// why it did not (Electron's shell.openPath).
export const answerOpenPath = (app: ElectronApplication, said: string): Promise<void> =>
  app.evaluate((_electron, answer) => {
    (globalThis as unknown as { openPathSays: string }).openPathSays = answer;
  }, said);

// The files the system was asked to open, as stubDesktop kept them.
export const openedPathsBy = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => (globalThis as unknown as { openedPaths: string[] }).openedPaths);

// The cookies of the application's session: the desktop sign-in sets none.
export const cookiesOf = (app: ElectronApplication): Promise<number> =>
  app.evaluate(async ({ session }) => (await session.defaultSession.cookies.get({})).length);

// The major of the Electron the application runs on, read in its main process.
export const electronMajorOf = (app: ElectronApplication): Promise<string | undefined> =>
  app.evaluate(() => process.versions.electron.split('.')[0]);

// A link of tillerly:// given to the application as macOS gives it: its open-url event.
export const openOutsideLink = (app: ElectronApplication, link: string): Promise<void> =>
  app.evaluate(({ app: electron }, given) => {
    electron.emit('open-url', { preventDefault: () => undefined }, given);
  }, link);

// The application's icon in the Dock clicked, as macOS tells it: its activate event.
export const activateDock = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ app: electron }) => {
    electron.emit('activate');
  });

export const openedBy = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);

export const askedBy = (app: ElectronApplication): Promise<AskedQuestion[]> =>
  app.evaluate(() => (globalThis as unknown as { asked: AskedQuestion[] }).asked);

// The notifications the app showed, as stubDesktop kept them.
export const notifiedBy = (app: ElectronApplication): Promise<ShownNotification[]> =>
  app.evaluate(() => (globalThis as unknown as { notified: ShownNotification[] }).notified);

// The body of the summary of what waits (D161), as the app writes it.
const SUMMARY_BODY = 'Open Work to see them.';

// The notifications the app showed, but the summary of what waits: told when its stream opens, from
// whatever the other specs left open for the member.
export const notifiedButSummaryBy = async (
  app: ElectronApplication,
): Promise<ShownNotification[]> =>
  (await notifiedBy(app)).filter((shown) => shown.body !== SUMMARY_BODY);

// The commands of the Runner the app ran, as the fake Runner kept them: the variables given a value by
// their names.
export const commandsOf = (home: string): FakeRunnerCommand[] => {
  const file = join(dataDirOf(home), 'fake-runner-commands.jsonl');
  return existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => JSON.parse(line) as FakeRunnerCommand)
    : [];
};

const stateFile = (home: string): string => join(dataDirOf(home), 'fake-runner.json');
const stateOf = (home: string): FakeRunnerState =>
  JSON.parse(readFileSync(stateFile(home), 'utf8')) as FakeRunnerState;

// The service an installation removed left behind: its file there, no Runner of it running, no pairing
// in the data folder, which is new.
export const seedServiceLeftBehind = (home: string): void => {
  mkdirSync(dataDirOf(home), { recursive: true, mode: 0o700 });
  writeFileSync(
    stateFile(home),
    JSON.stringify({ installed: true, enabled: true, variables: [], sessions: [], serving: null }),
  );
};

// A machine whose pairing was forgotten, as its Runner leaves the folder once revoked.
export const seedForgottenPairing = (home: string): void => {
  seedServiceLeftBehind(home);
  mkdirSync(join(dataDirOf(home), 'runner'), { recursive: true, mode: 0o700 });
  writeFileSync(
    join(dataDirOf(home), 'runner', 'forgotten.json'),
    JSON.stringify({ forgottenAt: '2026-12-15T10:00:00.000Z' }),
    { mode: 0o600 },
  );
};

// A machine as a new data folder has it, but for this machine's API: no service, no pairing, no command
// run yet.
export const resetMachine = (home: string): void => {
  stopFakeService(home);
  [
    'fake-runner.json',
    'fake-runner-commands.jsonl',
    'fake-runner-ends',
    'fake-runner-settings.json',
    join('runner', 'credentials.json'),
    join('runner', 'forgotten.json'),
    join('runner', 'control.sock'),
  ].forEach((file) => rmSync(join(dataDirOf(home), file), { force: true }));
};

// The pairing kept, its service gone: removed by hand, or by another program.
export const removeService = (home: string): void => {
  stopFakeService(home);
  ['fake-runner.json', 'fake-runner-commands.jsonl'].forEach((file) =>
    rmSync(join(dataDirOf(home), file), { force: true }),
  );
};

// Whether the Runner its service starts ends at once, as one that cannot start.
export const breakRunner = (home: string): void =>
  writeFileSync(join(dataDirOf(home), 'fake-runner-ends'), '');
export const mendRunner = (home: string): void =>
  rmSync(join(dataDirOf(home), 'fake-runner-ends'), { force: true });

// The sessions the fake Runner says it runs, as a Runner holding them says them on its socket.
export const runSessions = (home: string, sessions: FakeRunnerSession[]): void => {
  const state = stateOf(home);
  writeFileSync(
    stateFile(home),
    JSON.stringify({
      installed: state.installed,
      enabled: state.enabled,
      variables: state.variables,
      sessions,
      serving: state.serving,
    }),
  );
};

// A job of the fake Runner waiting for its machine's confirmation (D160), as the Runner says it on its
// control socket: the fake keeps it in its confirmations' file until the app answers.
const confirmationsFile = (home: string): string =>
  join(dataDirOf(home), 'fake-runner-confirmations.json');

export const askConfirmation = (home: string, asked: ConfirmationAskedOfMachine): void =>
  writeFileSync(confirmationsFile(home), JSON.stringify({ asking: [asked], confirmed: [] }));

// What the fake Runner holds of its machine's confirmations: the jobs waiting, the lines kept.
export const confirmationsOf = (home: string): FakeRunnerConfirmations =>
  JSON.parse(readFileSync(confirmationsFile(home), 'utf8')) as FakeRunnerConfirmations;

// The Runner the fake service runs, stopped: it outlives the app, as a service does. Never pid 0,
// which would be the test's own process group.
export const stopFakeService = (home: string): void => {
  const serving = existsSync(stateFile(home)) ? stateOf(home).serving : null;
  stopProcesses([serving]);
};

const stopProcesses = (pids: readonly (number | null)[]): void =>
  pids
    .filter((pid): pid is number => pid !== null && pid > 0)
    .forEach((pid) => {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        // Gone already.
      }
    });
