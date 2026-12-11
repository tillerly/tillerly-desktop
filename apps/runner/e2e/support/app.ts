import { _electron, type ElectronApplication, type Page, test } from '@playwright/test';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import {
  APP_MAIN,
  DASHBOARD_ORIGIN,
  DASHBOARD_VIDEO_SIZE,
  FAKE_RUNNER,
  MOCK_KEYCHAIN,
  THIS_MACHINE_SCHEME,
} from '../e2e.constants';
import type { FakeRunnerState, RunningFake } from './e2e.interface';

// Tillerly Desktop started on a home and a data folder of the test's, so that nothing is written in the
// machine's own: its control plane the fake's, its feed of updates the test's (--update-feed), its
// Runner the fake one, run by the test's Node. Filmed into the test's folder.
export const launchApp = (
  home: string,
  controlPlane: string,
  updateFeed: string,
): Promise<ElectronApplication> =>
  _electron.launch({
    args: [APP_MAIN, '--url', controlPlane, '--update-feed', updateFeed, MOCK_KEYCHAIN],
    env: {
      PATH: process.env.PATH ?? '',
      HOME: home,
      LANG: 'en_US.UTF-8',
      TILLERLY_DATA_DIR: dataDirOf(home),
      TILLERLY_RUNNER_NODE: process.execPath,
      TILLERLY_RUNNER_SCRIPT: FAKE_RUNNER,
    },
    recordVideo: { dir: test.info().outputDir, size: DASHBOARD_VIDEO_SIZE },
  });

export const dataDirOf = (home: string): string => join(home, 'data');

// The dashboard's window (D180): the application's first, opened at a person's start.
export const dashboardOf = async (app: ElectronApplication): Promise<Page> => {
  const window = await app.firstWindow();
  await window.waitForURL(`${DASHBOARD_ORIGIN}/**`);
  return window;
};

// This machine, the Runner's window: the one open, else opened from the dashboard's bridge.
export const thisMachineOf = async (app: ElectronApplication): Promise<Page> => {
  const open = app.windows().find((window) => window.url().startsWith(THIS_MACHINE_SCHEME));
  if (open !== undefined) {
    return open;
  }
  const dashboard = await dashboardOf(app);
  const opening = app.waitForEvent('window');
  await dashboard.evaluate(() =>
    (
      window as unknown as { tillerlyDesktop: { openThisMachine(): void } }
    ).tillerlyDesktop.openThisMachine(),
  );
  const machine = await opening;
  await machine.waitForLoadState('domcontentloaded');
  return machine;
};

// The example person signs in, in the application's window, as they do in a browser.
export const signInHere = async (dashboard: Page, fake: RunningFake): Promise<void> => {
  await dashboard.getByRole('textbox', { name: 'Email' }).fill(fake.email);
  await dashboard.getByRole('textbox', { name: 'Password' }).fill(fake.password);
  await dashboard.getByRole('button', { name: 'Sign in' }).click();
  await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/t/**`);
};

// The application's cookies: the desktop sign-in sets none.
export const cookiesOf = (app: ElectronApplication): Promise<number> =>
  app.evaluate(async ({ session }) => (await session.defaultSession.cookies.get({})).length);

// The Runner the fake service serves, stopped: the test's home is removed after it.
export const stopFakeService = (home: string): void => {
  const file = join(dataDirOf(home), 'fake-runner.json');
  const serving = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as FakeRunnerState).serving
    : null;
  if (serving !== null && serving > 0) {
    stopProcess(serving);
  }
};

// A process stopped; one gone already (ESRCH) is what was wanted, any other failure is the test's.
const GONE = 'ESRCH';
const stopProcess = (pid: number): void => {
  try {
    process.kill(pid, 'SIGTERM');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== GONE) {
      throw error;
    }
  }
};

// The test's home removed; Electron may still write in it while it quits, and the removal tries again.
const REMOVAL_TRIES = { maxRetries: 20, retryDelay: 100 } as const;
export const removeHome = (home: string): void =>
  rmSync(home, {
    recursive: true,
    force: true,
    maxRetries: REMOVAL_TRIES.maxRetries,
    retryDelay: REMOVAL_TRIES.retryDelay,
  });
