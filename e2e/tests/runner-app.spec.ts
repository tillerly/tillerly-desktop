import { expect, test } from './support/answers';
import { existsSync, mkdtempSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { API_URL } from '../stack/stack.constants';
import { FAKE_DESKTOP_LATEST } from '../vendors/vendors.constants';
import {
  askConfirmation,
  askedBy,
  commandsOf,
  confirmationsOf,
  launchFollowingSystem,
  launchRunnerApp,
  dataDirOf,
  notifiedButSummaryBy,
  openedBy,
  removeHome,
  runSessions,
  seedPairedRunner,
  setSystemTheme,
  appsGiven,
  stopAppsGiven,
  stopFakeService,
  stubDesktop,
  thisMachineOf,
  startAgain,
} from './support/runner-app';
import { seedBuilderTicket } from './support/builder';
import { developerMuted, resetDeveloperMutes } from './support/notifications';
import { forgetDeveloperRunner } from './support/runners';
import { signIn, StackApi } from './support/stack-api';
import type { SeededStep } from './support/support.interface';
import { seedTicket } from './support/tickets';
import { WORK } from './support/work';

// The Runner app (D157) driven through This machine, the window of Tillerly Desktop (D180), on a
// home of the test's own over the fake Runner: a machine paired and its code approved on Settings ›
// Runner, its service installed and online; a command secret confirmed on this machine (D160); and
// another control plane typed with the app's command, which starts no second app.

// A value the member types for a variable of their sessions: the window never shows it again, and
// the app gives it to the Runner's command only.
const VALUE = 'acme-sandbox-e2e-value';
// A ticket of the member's whose pull request they say opened, from Work: its notification comes
// right after the API's write, on the app's stream.
const NOTIFIED_REPOSITORY = 'acme/service-57';
const NOTIFIED_TICKET = 'ACME-457';
const NOTIFIED_MS = 15_000;
const DONE: SeededStep = { state: 'done', detail: {} };
const SKIPPED: SeededStep = { state: 'skipped', detail: {} };
// The pairing, the approval in the browser and the service's start take a few seconds each.
const PAIRED_MS = 30_000;
// Electron started again by a command: a few seconds.
const STARTED_MS = 30_000;
// A command secret's command the member's Policy runs outside the sandbox (D160), and what
// Confirmed on this machine says with none.
const SECRET_COMMAND = 'gcloud auth print-access-token';
const CONFIRMED_NONE = 'No command confirmed: each is asked at the first session that needs it.';
// Another control plane, typed with the app's command while the app runs: nothing is asked of it. Its
// address is this run's own, so that only an app given it is ever stopped.
const OTHER_CONTROL_PLANE = `https://tillerly-${Date.now()}.acme.example`;
// A card of This machine in each theme: the palette's card surface, light and dark (D148).
const CARD_LIGHT = 'rgb(255, 255, 255)';
const CARD_DARK = 'rgb(26, 29, 31)';

// The Runner app (D157), driven as its member would: This machine, the window of Tillerly
// Desktop the Runner's bundle holds (D180), on a home and a data folder of the test's, its Runner the
// fake of e2e/vendors — which pairs with the stack's API as the Runner does —, so that neither launchd
// nor the member's Runner is touched. The application approves a pairing by itself once signed in
// (tillerly-desktop.spec.ts); here, signed in as nobody, its code is approved as a Runner of npm's is,
// on Settings › Runner in this test's browser, signed in as the member.
test.describe('The Runner app: the Runner from the menu bar (D157)', () => {
  test.beforeEach(async () => {
    await forgetDeveloperRunner();
    await resetDeveloperMutes();
  });

  test.afterEach(async () => {
    await forgetDeveloperRunner();
    await resetDeveloperMutes();
  });

  test('Given a machine not paired, when the member pairs it from This machine — no control plane typed, no browser opened (D180) — and approves its code on Settings › Runner, then the app installs its service and shows it online; stopped while a session runs it asks first, says it is stopped and starts again; a variable added is saved by its name, its value never shown; a kind of notification muted is kept by the API for the member — a Permission request locked on (D161) —, and a pull request the member says opened from Work is shown in the app’s words (D158)', async ({
    page,
  }) => {
    test.setTimeout(PAIRED_MS * 4);
    // Short: a Unix socket's path is 104 bytes at most on macOS.
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      const window = await thisMachineOf(app);

      // Not paired: the window pairs it with the control plane the application was given — never
      // typed —, and says the application approves it once signed in, which it is not.
      await expect(window.getByRole('heading', { name: 'Pair this machine' })).toBeVisible();
      await expect(window.getByLabel('Control plane')).toHaveCount(0);
      await expect(window.getByText('Sign in to Tillerly to pair this machine.')).toBeVisible();
      await expect(window.getByText(hostname(), { exact: true })).toBeVisible();
      await window.getByRole('button', { name: 'Pair', exact: true }).click();
      await expect(window.getByText('Code', { exact: true })).toBeVisible();
      const code = (await window.getByRole('definition').textContent()) ?? '';
      expect(code).not.toBe('');
      // No browser opened: a member's dashboard is the application's.
      expect(await openedBy(app)).toEqual([]);

      await signIn(page);
      await page.goto(`/settings/runner?code=${code}`);
      // The page tells a member with no Runner that Tillerly Desktop pairs a machine, with no command
      // of npm (D187); the code of the link stays for the Runner asking.
      await expect(
        page.getByText(
          'On the machine your sessions should run on, open Tillerly Desktop and sign in: it pairs that machine by itself.',
        ),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Pair this Runner' }).click();
      await expect(page.getByRole('heading', { name: hostname() })).toBeVisible();

      // Paired: the app stopped the Runner it paired, installed the service, which runs it online.
      const state = window.getByRole('status');
      await expect(window.getByRole('heading', { name: 'Settings of this machine' })).toBeVisible({
        timeout: PAIRED_MS,
      });
      await expect(state).toContainText(`Online · ${hostname()}`, { timeout: PAIRED_MS });
      expect(commandsOf(home).map((command) => command.args)).toEqual([['service', 'install']]);
      await expect(window.getByText(`paired with ${new URL(API_URL).host}`)).toBeVisible();
      // Its feed has a newer Tillerly Desktop: said and offered, never downloaded here —
      // nothing downloads until the person asks.
      await expect(window.getByText(`Tillerly ${FAKE_DESKTOP_LATEST} is available.`)).toBeVisible();
      await expect(window.getByRole('button', { name: 'Download' })).toBeVisible();

      // A session runs: Stop asks first, naming it, then the Runner is stopped until Start.
      runSessions(home, [{ runId: 'run-e2e-1', tickets: ['ACME-143'] }]);
      await expect(state).toContainText('1 session: ACME-143');
      await window.getByRole('button', { name: 'Stop', exact: true }).click();
      await expect(state).toContainText('Stopped · queued sessions wait');
      expect(await askedBy(app)).toEqual([
        { title: 'Stop the Runner?', detail: '1 session (ACME-143) will fail. Queued ones wait.' },
      ]);
      await window.getByRole('button', { name: 'Start', exact: true }).click();
      await expect(state).toContainText(`Online · ${hostname()}`);

      // A variable of the sessions, added and saved: asked first while the session runs, given to
      // the Runner's command by its name, its value never shown again.
      await window.getByRole('button', { name: 'Add a variable' }).click();
      const dialog = window.getByRole('dialog');
      await dialog.getByLabel('Name').fill('GCP_PROJECT');
      await dialog.getByLabel('Value').fill(VALUE);
      await dialog.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(window.getByText('Added', { exact: true })).toBeVisible();
      await window.getByRole('button', { name: 'Save', exact: true }).click();
      await expect
        .poll(() => commandsOf(home).at(-1))
        .toEqual({ args: ['service', 'env', '--set', 'GCP_PROJECT'], given: ['GCP_PROJECT'] });
      await expect(window.getByText('GCP_PROJECT', { exact: true })).toBeVisible();
      await expect(window.getByText('Added', { exact: true })).toBeHidden();
      await expect(state).toContainText(`Online · ${hostname()}`);
      expect((await askedBy(app)).map((question) => question.title)).toEqual([
        'Stop the Runner?',
        'Save, and restart the Runner?',
      ]);
      expect(await window.content()).not.toContain(VALUE);
      expect(commandsOf(home).map((command) => command.args)).toEqual([
        ['service', 'install'],
        ['service', 'stop'],
        ['service', 'start'],
        ['service', 'env', '--set', 'GCP_PROJECT'],
      ]);

      // Notifications (D158, D161): read from the API once paired — each kind on but another
      // actor's failed session, a Permission request locked on —; one muted at once, kept by the API
      // for the member, nothing written on the machine, nothing restarted.
      const notifications = window.getByRole('region', { name: 'Notifications' });
      await expect(notifications.getByRole('checkbox', { name: 'Build failed' })).toBeChecked();
      await expect(
        notifications.getByRole('checkbox', { name: 'Session failed' }),
      ).not.toBeChecked();
      const locked = notifications.getByRole('checkbox', { name: 'Permission requests' });
      await expect(locked).toBeChecked();
      await expect(locked).toBeDisabled();
      await expect(notifications.getByText('A session waits for your answer')).toBeVisible();
      await notifications.getByRole('checkbox', { name: 'Build failed' }).click();
      await expect(notifications.getByRole('checkbox', { name: 'Build failed' })).not.toBeChecked();
      await expect.poll(() => developerMuted()).toEqual(['session_failed', 'build_failed']);
      // Nothing written on the machine: the application keeps no app.json (D180).
      expect(existsSync(join(dataDirOf(home), 'runner', 'app.json'))).toBe(false);
      expect(commandsOf(home)).toHaveLength(4);

      // A ticket of the member's, pushed by a resolver: they say its pull request opened from
      // Work's menu, and the app — listening with its Runner's token — shows it in its words.
      const api = new StackApi(page);
      await api.connectBitbucket();
      const [project] = await api.importRepositories([NOTIFIED_REPOSITORY]);
      await seedBuilderTicket({
        key: NOTIFIED_TICKET,
        summary: 'Rotate the deploy key',
        projectId: project.id,
        status: 'active',
        planId: null,
        steps: {
          plan: DONE,
          publish: SKIPPED,
          resolve: DONE,
          pull_request: { state: 'needs_you', detail: {} },
        },
      });
      await seedTicket({
        key: NOTIFIED_TICKET,
        projectId: project.id,
        status: 'pushed',
        branch: `fix/${NOTIFIED_TICKET}`,
        pullRequestId: null,
      });
      await page.goto(WORK);
      await page
        .getByRole('region', { name: 'Your tickets' })
        .getByRole('button', { name: `More actions for ${NOTIFIED_TICKET}` })
        .click();
      await page.getByRole('menuitemradio', { name: 'PR open' }).click();
      // Its title says whose work it is (D175): a person's app hears every tenant of theirs.
      const { name: organization } = await api.organizationTenant();
      await expect
        .poll(() => notifiedButSummaryBy(app), { timeout: NOTIFIED_MS })
        .toEqual([
          {
            title: `${NOTIFIED_TICKET}: pull request opened · ${organization}`,
            body: 'Review it from Work.',
          },
        ]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });
  test('Given a paired machine whose Runner holds a job with a command secret this machine has not confirmed, when the job asks, then the window opens on Confirm on this machine with the line whole and its warning; confirmed, the line is kept and listed in Settings of this machine, and removed from there (D160)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      const window = await thisMachineOf(app);
      await expect(window.getByRole('status')).toContainText(`Online · ${hostname()}`, {
        timeout: PAIRED_MS,
      });
      await expect(window.getByText(CONFIRMED_NONE)).toBeVisible();

      askConfirmation(home, {
        id: 'asked-e2e',
        runId: 'run-e2e',
        tickets: ['ACME-143'],
        lines: [{ variable: 'GCP_TOKEN', command: SECRET_COMMAND }],
        askedAt: new Date().toISOString(),
      });

      await expect(window.getByRole('heading', { name: 'Confirm on this machine' })).toBeVisible();
      await expect(window.getByText('ACME-143 · waiting to start')).toBeVisible();
      await expect(window.getByText(`$GCP_TOKEN ← ${SECRET_COMMAND}`)).toBeVisible();
      await expect(
        window.getByText('Outside the sandbox a command reaches every file and every host'),
      ).toBeVisible();
      await window.getByRole('button', { name: 'Confirm', exact: true }).click();

      // The Runner took the answer: no job waits, the line is kept, and Settings of this machine lists it.
      await expect(window.getByRole('heading', { name: 'Settings of this machine' })).toBeVisible();
      expect(confirmationsOf(home).asking).toEqual([]);
      expect(
        confirmationsOf(home).confirmed.map(({ variable, command }) => ({ variable, command })),
      ).toEqual([{ variable: 'GCP_TOKEN', command: SECRET_COMMAND }]);
      const confirmed = window.getByRole('region', { name: 'Confirmed on this machine' });
      await expect(confirmed.getByText(`$GCP_TOKEN ← ${SECRET_COMMAND}`)).toBeVisible();

      await confirmed.getByRole('button', { name: `Remove ${SECRET_COMMAND}` }).click();

      await expect(confirmed.getByText(CONFIRMED_NONE)).toBeVisible();
      expect(confirmationsOf(home).confirmed).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a paired machine, when the system turns dark and light again, then This machine follows it: the interface’s dark palette on its root and its cards, then the light one (D148, D200)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchFollowingSystem(home, API_URL);
    try {
      await stubDesktop(app);
      await setSystemTheme(app, 'light');
      const window = await thisMachineOf(app);
      await expect(window.getByRole('status')).toContainText(`Online · ${hostname()}`, {
        timeout: PAIRED_MS,
      });
      const root = window.locator('html');
      const confirmed = window.getByRole('region', { name: 'Confirmed on this machine' });
      await expect(root).not.toHaveClass(/\bdark\b/);
      await expect(confirmed).toHaveCSS('background-color', CARD_LIGHT);

      await setSystemTheme(app, 'dark');

      await expect(root).toHaveClass(/\bdark\b/);
      await expect(confirmed).toHaveCSS('background-color', CARD_DARK);

      await setSystemTheme(app, 'light');

      await expect(root).not.toHaveClass(/\bdark\b/);
      await expect(confirmed).toHaveCSS('background-color', CARD_LIGHT);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given Tillerly Desktop open on a machine not paired, when the member starts it again with --url and another control plane, then no second app starts: the one that runs pairs with that control plane from then on, never saved', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      const window = await thisMachineOf(app);
      await expect(window.getByRole('heading', { name: 'Pair this machine' })).toBeVisible();
      const windows = app.windows().length;

      // Electron started again on the same main process, which finds the app there and quits.
      await startAgain(home, OTHER_CONTROL_PLANE);
      // The Electron it started told the running one, and quit.
      await expect.poll(() => appsGiven(OTHER_CONTROL_PLANE), { timeout: STARTED_MS }).toBe(0);

      // Pair asks that control plane for a code — the one the later start named —, which does not
      // answer: the window names it, asking, then in the command to try.
      await window.getByRole('button', { name: 'Pair', exact: true }).click();
      await expect(
        window.getByText(new URL(OTHER_CONTROL_PLANE).host, { exact: false }).first(),
      ).toBeVisible({ timeout: STARTED_MS });
      expect(app.windows()).toHaveLength(windows);
      expect(existsSync(join(dataDirOf(home), 'runner', 'app.json'))).toBe(false);
      // No command of the Runner's service ran.
      expect(commandsOf(home)).toEqual([]);
    } finally {
      await app.close();
      stopAppsGiven(OTHER_CONTROL_PLANE);
      removeHome(home);
    }
  });
});
