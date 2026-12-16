import { expect, test } from './support/answers';
import { existsSync, mkdtempSync, statSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { API_URL, DEVELOPER, VENDORS_URL } from '../stack/stack.constants';
import { FAKE_DESKTOP_LATEST, OUTDATED_CONTROL_PLANE_PATH } from '../vendors/vendors.constants';
import {
  answerQuestions,
  askedBy,
  commandsOf,
  cookiesOf,
  DASHBOARD_ORIGIN,
  DASHBOARD_VIDEO_SIZE,
  dashboardOf,
  DESKTOP_VERSION,
  dataDirOf,
  electronMajorOf,
  launchRunnerApp,
  openedBy,
  openOutsideLink,
  removeHome,
  seedForgottenPairing,
  seedServiceLeftBehind,
  stopFakeService,
  stubDesktop,
  thisMachineOf,
} from './support/runner-app';
import { forgetDeveloperRunner, seedDeveloperRunner } from './support/runners';

// Tillerly Desktop's shell (D180), driven through Electron as a person would: the dashboard
// in the application's window on its own scheme, its /api forwarded by the main process with the
// desktop sign-in's token, This machine opened from it, links from outside, the pairing approved by
// itself; a newer version offered at the top of the dashboard, and the screen of a version the control
// plane no longer supports (D173, D181), against a stand-in of the fake vendors. Its home and data
// folder are the test's, its Runner the fake of e2e/vendors, its keychain Electron's mock: neither the
// member's Runner nor their Keychain is touched.
// Against the API (D175): the Tillerly-Client exemption from the Origin rule (a request of the
// main process carries Sec-Fetch-Site: none and no Origin), Tillerly-Sign-In-Token on the routes that
// begin a sign-in, the bearer read, PUT /api/runners/mine out of the tenant and its 409
// RUNNER_ON_ANOTHER_MACHINE.
// A page a vendor's link names, which the application hands to the browser.
const VENDOR_PAGE = 'https://docs.acme.example/runbook';
const ELSEWHERE = 'https://elsewhere.acme.example/';
// The Electron the application runs on. On 45 a window dragged by its title bar to another display
// goes back to the first one when it is zoomed or made full screen (electron/electron#55518), and no
// test can drag a title bar: a later major is tried by hand on two displays, then written here.
const ELECTRON_MAJOR = '44';
// The pairing, its approval and the service's start take a few seconds each.
const PAIRED_MS = 30_000;
// The other machine of the member's, paired before this one.
const OTHER_MACHINE = 'acme-imac';

// The member signs in, in the application's window, as they do in a browser.
const signInHere = async (dashboard: Page): Promise<void> => {
  await dashboard.getByRole('textbox', { name: 'Email' }).fill(DEVELOPER.email);
  await dashboard.getByRole('textbox', { name: 'Password' }).fill(DEVELOPER.password);
  await dashboard.getByRole('button', { name: 'Sign in' }).click();
  await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/**/work`);
};

const signInFile = (home: string): string => join(dataDirOf(home), 'runner', 'sign-in.json');

// The application on a machine never paired, its desktop's edges stubbed: its control plane the
// stack's API, or the one given.
const started = async (home: string, controlPlane = API_URL): Promise<ElectronApplication> => {
  const app = await launchRunnerApp(home, controlPlane, process.execPath, DASHBOARD_VIDEO_SIZE);
  await stubDesktop(app);
  return app;
};

// The control plane that no longer supports the Tillerly Desktop under test: the fake vendors'
// stand-in, its minimum the version the feed offers.
const OUTDATED_CONTROL_PLANE = `${VENDORS_URL}${OUTDATED_CONTROL_PLANE_PATH}`;
// A version as a regular expression reads it: its dots literal.
const literalOf = (version: string): string => version.replaceAll('.', '\\.');
// What the update screen says of the version the application is — its package's, exactly — and the
// one it needs.
const NO_LONGER_SUPPORTED = new RegExp(
  `^This version \\(${literalOf(DESKTOP_VERSION)}\\) is no longer supported\\. Version ${literalOf(FAKE_DESKTOP_LATEST)} or newer is needed\\.$`,
);

test.describe('Tillerly Desktop: the dashboard in the application (D180)', () => {
  test.beforeEach(async () => {
    await forgetDeveloperRunner();
  });

  test.afterEach(async () => {
    await forgetDeveloperRunner();
  });

  test('Given Tillerly Desktop started, then its window is the dashboard on its own scheme — the sign-in, a secure context, the bridge, no cookie —; a vendor’s link and a page elsewhere go to the browser, the window staying; a link of an invitation from outside opens its page, one of another page nothing; the bridge opens This machine, which says to sign in to pair', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    const app = await started(home);
    try {
      const dashboard = await dashboardOf(app);

      // The dashboard's bundle, built into the application, on tillerly-app://dashboard: signed
      // in as nobody, its router takes it to its sign-in.
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await expect(dashboard.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      expect(
        await dashboard.evaluate(() => ({
          secure: window.isSecureContext,
          bridge: Object.keys((window as unknown as { tillerlyDesktop: object }).tillerlyDesktop),
          cookie: document.cookie,
        })),
      ).toEqual({
        secure: true,
        // This machine; the update followed, downloaded and installed; and this machine's API's
        // start followed, tried again and its copy shown.
        bridge: [
          'openThisMachine',
          'onUpdate',
          'downloadUpdate',
          'restartToUpdate',
          'onStart',
          'tryAgain',
          'showCopy',
        ],
        cookie: '',
      });
      expect(await cookiesOf(app)).toBe(0);
      expect(await electronMajorOf(app)).toBe(ELECTRON_MAJOR);

      // A new window asked by the page, and a navigation elsewhere: the browser's, never the
      // application's.
      await dashboard.evaluate((page) => window.open(page), VENDOR_PAGE);
      await dashboard.evaluate((page) => {
        window.location.href = page;
      }, ELSEWHERE);
      await expect.poll(() => openedBy(app)).toEqual([VENDOR_PAGE, ELSEWHERE]);
      expect(dashboard.url()).toBe(`${DASHBOARD_ORIGIN}/sign-in`);
      expect(app.windows()).toHaveLength(1);

      // A link from outside: the hand-off page gives tillerly://join#<token>, which opens its
      // page with its token; tillerly:// of another page opens nothing.
      await openOutsideLink(app, 'tillerly://join#tok-desktop-e2e');
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/join#tok-desktop-e2e`);
      await expect(dashboard.getByRole('heading', { name: /^Join/ })).toBeVisible();
      await openOutsideLink(app, 'tillerly://settings/runner?code=K7QX-M2PA');
      await expect(dashboard).toHaveURL(`${DASHBOARD_ORIGIN}/join#tok-desktop-e2e`);

      // The bridge: This machine, the Runner app's window, with what its pairing waits for.
      const machine = await thisMachineOf(app);
      await expect(machine.getByRole('heading', { name: 'Pair this machine' })).toBeVisible();
      await expect(machine.getByText('Sign in to Tillerly to pair this machine.')).toBeVisible();
      await expect(machine.getByText(hostname(), { exact: true })).toBeVisible();
      expect(app.windows()).toHaveLength(2);
      // Nothing was paired nor started on its own: the person is signed in as nobody.
      expect(commandsOf(home)).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a machine never paired, when the member signs in in the window, then no cookie is set and the token is kept by the main process alone, in a 0600 file; the application pairs this machine by itself — no code typed, no browser —, Settings › Runner names This machine and says another machine pairs itself in Tillerly Desktop, and signing out forgets the token', async () => {
    test.setTimeout(PAIRED_MS * 4);
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    const app = await started(home);
    try {
      const dashboard = await dashboardOf(app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await signInHere(dashboard);

      // The desktop sign-in: no cookie, the token in the main process's keeping.
      expect(await cookiesOf(app)).toBe(0);
      expect(statSync(signInFile(home)).mode & 0o777).toBe(0o600);
      expect(await dashboard.evaluate(() => document.cookie)).toBe('');

      // Signed in on a machine never paired: the Runner asks for a code, the application
      // approves it, installs its service; no browser opened.
      const machine = await thisMachineOf(app);
      await expect(machine.getByRole('status')).toContainText(`Online · ${hostname()}`, {
        timeout: PAIRED_MS,
      });
      expect(commandsOf(home).map((command) => command.args)).toEqual([['service', 'install']]);
      expect(await openedBy(app)).toEqual([]);

      // Settings › Runner in the application names This machine, never npm's commands; its
      // "Pair another machine" says to sign in to Tillerly Desktop there.
      await dashboard.goto(`${DASHBOARD_ORIGIN}/settings/runner`);
      await expect(dashboard.getByRole('heading', { name: hostname() })).toBeVisible();
      await expect(
        dashboard
          .getByRole('region', { name: 'Pair another machine' })
          .getByText(
            'On the other machine, open Tillerly Desktop and sign in: it pairs that machine by itself.',
          ),
      ).toBeVisible();
      await expect(dashboard.getByText('tillerly-runner app --url', { exact: false })).toHaveCount(
        0,
      );

      // Signing out ends the sign-in: its token is forgotten with its file.
      await dashboard.evaluate(() => fetch('/api/sign-in', { method: 'DELETE' }));
      await expect.poll(() => existsSync(signInFile(home))).toBe(false);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given the service a removed installation left behind and a new data folder, when the member signs in, then the application pairs this machine by itself, as one never paired: nothing to press', async () => {
    test.setTimeout(PAIRED_MS * 4);
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    seedServiceLeftBehind(home);
    const app = await started(home);
    try {
      const dashboard = await dashboardOf(app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await signInHere(dashboard);

      const machine = await thisMachineOf(app);
      await expect(machine.getByRole('status')).toContainText(`Online · ${hostname()}`, {
        timeout: PAIRED_MS,
      });
      expect(commandsOf(home).map((command) => command.args)).toEqual([['service', 'install']]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a machine whose Runner was revoked, when the member signs in, then the application pairs nothing by itself: This machine waits for Pair', async () => {
    test.setTimeout(PAIRED_MS * 2);
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    seedForgottenPairing(home);
    const app = await started(home);
    try {
      const dashboard = await dashboardOf(app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await signInHere(dashboard);

      // Signed in: This machine no longer says to sign in, and still offers Pair.
      const machine = await thisMachineOf(app);
      await expect(machine.getByText('Sign in to Tillerly to pair this machine.')).toHaveCount(0);
      await expect(machine.getByRole('button', { name: 'Pair', exact: true })).toBeVisible();
      expect(commandsOf(home)).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a newer Tillerly Desktop on the feed, when the member has signed in in the window, then the dashboard says it is available at its top, with Download and Later; Later hides it (D181)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    const app = await started(home);
    try {
      const dashboard = await dashboardOf(app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await signInHere(dashboard);

      // The feed read by the main process's updater, told to the dashboard through its preload.
      const available = `Tillerly ${FAKE_DESKTOP_LATEST} is available.`;
      const banner = dashboard.getByRole('status').filter({ hasText: available });
      await expect(banner).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Download' })).toBeVisible();
      await banner.getByRole('button', { name: 'Later' }).click();
      await expect(dashboard.getByText(available)).toHaveCount(0);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a control plane that supports Tillerly Desktop 99.0.0 or newer, when Tillerly Desktop opens, then its first request is refused 426 and the update screen takes the dashboard’s place — no sign-in page —, naming the version it is and the one it needs, with Update now (D173)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    const app = await started(home, OUTDATED_CONTROL_PLANE);
    try {
      const dashboard = await dashboardOf(app);

      await expect(
        dashboard.getByRole('heading', { name: 'Update Tillerly to keep working' }),
      ).toBeVisible();
      await expect(dashboard.getByText(NO_LONGER_SUPPORTED)).toBeVisible();
      await expect(dashboard.getByRole('button', { name: 'Update now' })).toBeVisible();
      await expect(
        dashboard.getByText('Your sessions keep running on this machine until you update.'),
      ).toBeVisible();
      await expect(dashboard.getByRole('textbox', { name: 'Email' })).toHaveCount(0);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given the member’s Runner paired on another machine, when the application approves this one, then it asks whether the sessions move here, naming that machine; kept there, This machine says so and offers Try again; moved, this machine is paired in its place', async () => {
    test.setTimeout(PAIRED_MS * 4);
    await seedDeveloperRunner({ name: OTHER_MACHINE, version: '0.5.1', protocolVersion: 2 });
    const home = mkdtempSync('/tmp/tl-e2e-desktop-');
    const app = await started(home);
    try {
      await answerQuestions(app, false);
      const dashboard = await dashboardOf(app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await signInHere(dashboard);

      // 409 RUNNER_ON_ANOTHER_MACHINE: the native dialog names the other machine; Keep them there.
      const machine = await thisMachineOf(app);
      await expect
        .poll(() => askedBy(app), { timeout: PAIRED_MS })
        .toEqual([
          {
            title: 'Move your sessions here?',
            detail: expect.stringContaining(OTHER_MACHINE) as unknown as string,
          },
        ]);
      await expect(
        machine.getByText(`Your sessions stay on ${OTHER_MACHINE}. This machine has no Runner.`),
      ).toBeVisible();

      // Try again, and Move them here: replace: true, this machine paired in the other's place.
      await answerQuestions(app, true);
      await machine.getByRole('button', { name: 'Try again' }).click();
      await expect(machine.getByRole('status')).toContainText(`Online · ${hostname()}`, {
        timeout: PAIRED_MS,
      });
      expect(await askedBy(app)).toHaveLength(2);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });
});
