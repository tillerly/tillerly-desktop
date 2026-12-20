import { expect, test } from './support/answers';
import { existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { API_URL } from '../stack/stack.constants';
import {
  answerOpenPath,
  askConfirmation,
  askedBy,
  closeConfirmationWindows,
  focusDashboard,
  confirmationWindowsOf,
  openedPathsBy,
  commandsOf,
  confirmationsOf,
  launchFollowingSystem,
  launchRunnerApp,
  DASHBOARD_ORIGIN,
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
  confirmationOf,
  machineOf,
  machineStateOf,
  signInInApp,
  dashboardOf,
  startAgain,
} from './support/runner-app';
import { seedBuilderTicket } from './support/builder';
import { developerMuted, resetDeveloperMutes } from './support/notifications';
import { forgetDeveloperRunner } from './support/runners';
import { signIn, StackApi } from './support/stack-api';
import type { SeededStep } from './support/support.interface';
import { seedTicket } from './support/tickets';
import { WORK } from './support/work';

// The person's machine with another's control plane (D157, D180), driven through Settings › This machine in
// the window of Tillerly Desktop (D206), on a home of the test's own over the fake Runner: paired by
// itself once the member signed in, its Runner stopped and started, a variable, the notifications; a
// command secret confirmed in the application's own window (D160), which follows the system's theme; and
// another control plane named by a later start, which starts no second app.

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
// its page says with none confirmed.
const SECRET_COMMAND = 'gcloud auth print-access-token';
const CONFIRMED_NONE = 'No command confirmed: each is asked at the first session that needs it.';
// Another control plane, typed with the app's command while the app runs: nothing is asked of it. Its
// address is this run's own, so that only an app given it is ever stopped.
const OTHER_CONTROL_PLANE = `https://tillerly-${Date.now()}.acme.example`;
// A card of the confirmation's window in each theme: the palette's surface, light and dark (D148).
const CARD_LIGHT = 'rgb(255, 255, 255)';
const CARD_DARK = 'rgb(26, 29, 31)';

// The job of the Runner waiting for its machine's confirmation.
const ASKED = {
  id: 'asked-e2e',
  runId: 'run-e2e',
  tickets: ['ACME-143'],
  lines: [{ variable: 'GCP_TOKEN', command: SECRET_COMMAND }],
  askedAt: new Date().toISOString(),
};

// A command its member allowed in a Permission request during the session, asked of the machine too
// (D154, D160).
const REQUESTED_COMMAND = 'kubectl get pods --namespace acme';
const ALLOWED_IN_REQUEST = {
  id: 'asked-request-e2e',
  runId: 'run-e2e',
  tickets: ['ACME-143'],
  lines: [{ variable: null, command: REQUESTED_COMMAND }],
  askedAt: new Date().toISOString(),
  reason: 'permission_request' as const,
};

// What the page is answered of who is asking, through the application: whatever its control plane answers,
// or nothing when it is out of reach.
const askedMe = (dashboard: Page): Promise<string> =>
  dashboard.evaluate(() =>
    fetch('/api/me').then(
      () => 'answered',
      () => 'out of reach',
    ),
  );

// Driven as its member would, on a home and a data folder of the test's, its Runner the fake of
// e2e/vendors — which pairs with the stack's API as the Runner does —, so that neither launchd nor the
// member's Runner is touched.
test.describe('The person’s machine in Tillerly Desktop, with another’s control plane (D157, D206)', () => {
  test.beforeEach(async () => {
    await forgetDeveloperRunner();
    await resetDeveloperMutes();
  });

  test.afterEach(async () => {
    await forgetDeveloperRunner();
    await resetDeveloperMutes();
  });

  test('Given a machine not paired, when the member signs in, then the application pairs it and installs its service, and Settings › This machine shows it ready; stopped while a session runs it asks first, says it is stopped and starts again; a variable added is confirmed and kept by its name, its value never shown; a kind of notification muted is kept by the API for the member — a Permission request locked on (D161) —, and a pull request the member says opened from Work is shown in the app’s words (D158)', async ({
    page,
  }) => {
    test.setTimeout(PAIRED_MS * 4);
    // Short: a Unix socket's path is 104 bytes at most on macOS.
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      await signInInApp(await dashboardOf(app));
      const window = await machineOf(app);
      const state = machineStateOf(window);
      await expect(state).toHaveText('Ready', { timeout: PAIRED_MS });
      expect(commandsOf(home).map((command) => command.args)).toEqual([['service', 'install']]);
      expect(await openedBy(app)).toEqual([]);

      // A session runs: Stop asks first, naming it, then the Runner is stopped until Start.
      runSessions(home, [{ runId: 'run-e2e-1', tickets: ['ACME-143'] }]);
      await expect(state).toHaveText('Ready · 1 session running');
      await window.getByRole('button', { name: 'Stop', exact: true }).click();
      await expect(state).toHaveText('Stopped · queued sessions wait');
      expect(await askedBy(app)).toEqual([
        {
          title: 'Stop what runs your sessions?',
          detail: '1 session (ACME-143) will fail. Queued ones wait.',
        },
      ]);
      await window.getByRole('button', { name: 'Start', exact: true }).click();

      // A variable of the sessions: confirmed by its name — the session that fails said too —, given to
      // the Runner's command, its value never shown.
      await expect(state).toHaveText('Ready · 1 session running');
      await window.getByRole('button', { name: 'Add variable' }).click();
      const dialog = window.getByRole('dialog');
      await dialog.getByLabel('Name').fill('GCP_PROJECT');
      await dialog.getByLabel('Value').fill(VALUE);
      await dialog.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(window.getByText('GCP_PROJECT', { exact: true })).toBeVisible();
      await expect(state).toHaveText('Ready · 1 session running');
      const asked = (await askedBy(app)).at(-1);
      expect(asked?.title).toBe('Give GCP_PROJECT to your sessions?');
      expect(asked?.detail).toContain('1 session (ACME-143) will fail.');
      expect(await window.content()).not.toContain(VALUE);
      expect(commandsOf(home)).toEqual([
        { args: ['service', 'install'], given: [] },
        { args: ['service', 'stop'], given: [] },
        { args: ['service', 'start'], given: [] },
        { args: ['config', 'variable', 'add', 'GCP_PROJECT'], given: [] },
        { args: ['service', 'env', '--set', 'GCP_PROJECT'], given: ['GCP_PROJECT'] },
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
      expect(commandsOf(home)).toHaveLength(5);

      // A ticket of the member's, pushed by a resolver: they say its pull request opened from
      // Work's menu, and the app — listening with its Runner's token — shows it in its words.
      await signIn(page);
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

  test('Given a paired machine whose Runner holds a job with a command secret this machine has not confirmed, when the job asks, then a window of the application’s own opens on it, the line whole with its warning; confirmed, it closes, and the line is kept and listed on Settings › This machine, and removed from there (D160, D206)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      await signInInApp(await dashboardOf(app));
      const page = await machineOf(app);
      await expect(machineStateOf(page)).toHaveText('Ready', { timeout: PAIRED_MS });
      await expect(page.getByText(CONFIRMED_NONE)).toBeVisible();

      askConfirmation(home, ASKED);

      const window = await confirmationOf(app);
      await expect(window.getByRole('heading', { name: 'Confirm on this machine' })).toBeVisible();
      await expect(window.getByText('ACME-143 · waiting to start')).toBeVisible();
      // A job that does not say why, as a Runner of an earlier version asks: its Policy's lines.
      await expect(
        window.getByText('Your Policy lets these out of the sandbox.', { exact: false }),
      ).toBeVisible();
      await expect(window.getByText(`$GCP_TOKEN ← ${SECRET_COMMAND}`)).toBeVisible();
      await expect(
        window.getByText('Outside the sandbox a command reaches every file and every host'),
      ).toBeVisible();
      const closed = window.waitForEvent('close');
      await window.getByRole('button', { name: 'Confirm', exact: true }).click();

      // The Runner took the answer: no job waits, the window is closed, and the line is kept.
      await closed;
      expect(confirmationsOf(home).asking).toEqual([]);
      expect(
        confirmationsOf(home).confirmed.map(({ variable, command }) => ({ variable, command })),
      ).toEqual([{ variable: 'GCP_TOKEN', command: SECRET_COMMAND }]);
      const confirmed = page.getByRole('region', { name: 'Confirmed commands' });
      await expect(confirmed.getByText(`$GCP_TOKEN ← ${SECRET_COMMAND}`)).toBeVisible();

      await confirmed
        .getByRole('button', { name: `Remove $GCP_TOKEN ← ${SECRET_COMMAND}` })
        .click();

      await expect(confirmed.getByText(CONFIRMED_NONE)).toBeVisible();
      expect(confirmationsOf(home).confirmed).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a job waiting for this machine’s confirmation whose window the person closed, then the window — a command allowed in a Permission request, said as such — does not open again by itself while the job asks; Settings › This machine says a session waits, and its button opens the window again, where the job is confirmed (D160, D220)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      await signInInApp(await dashboardOf(app));
      const page = await machineOf(app);
      await expect(machineStateOf(page)).toHaveText('Ready', { timeout: PAIRED_MS });
      askConfirmation(home, ALLOWED_IN_REQUEST);
      const first = await confirmationOf(app);
      // A command its member allowed in a Permission request: said as such, never as the Policy's.
      await expect(
        first.getByText('You allowed this in a Permission request of the session.', {
          exact: false,
        }),
      ).toBeVisible();
      await expect(first.getByText('Your Policy lets', { exact: false })).toHaveCount(0);

      // Closed by its own button, as the person closes it: the job still asks.
      const closed = first.waitForEvent('close');
      await closeConfirmationWindows(app);
      await closed;
      const waiting = page.getByText(
        'A session waits for you to confirm what it runs on this machine.',
      );
      await expect(waiting).toBeVisible();
      // The Runner tells its state again, the same job asking: nothing opens by itself.
      runSessions(home, [{ runId: 'run-e2e-1', tickets: ['ACME-150'] }]);
      await expect(machineStateOf(page)).toHaveText('Ready · 1 session running');
      expect(await confirmationWindowsOf(app)).toBe(0);

      await page.getByRole('button', { name: 'Confirm on this machine' }).click();

      const again = await confirmationOf(app);
      await expect(again.getByText('ACME-143 · waiting to start')).toBeVisible();
      await expect(again.getByText(REQUESTED_COMMAND)).toBeVisible();
      const confirmed = again.waitForEvent('close');
      await again.getByRole('button', { name: 'Confirm', exact: true }).click();
      await confirmed;
      expect(confirmationsOf(home).asking).toEqual([]);
      await expect(waiting).toHaveCount(0);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a job’s window armed and the person back on the dashboard, when the page asks for the window again, then it comes in front with its answers off a moment, as when it was first shown: a click meant for the dashboard never confirms (D160, D220)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      await signInInApp(await dashboardOf(app));
      const page = await machineOf(app);
      await expect(machineStateOf(page)).toHaveText('Ready', { timeout: PAIRED_MS });
      askConfirmation(home, ALLOWED_IN_REQUEST);
      const confirmation = await confirmationOf(app);
      const confirm = confirmation.getByRole('button', { name: 'Confirm', exact: true });
      await expect(confirm).toBeEnabled();

      // The person goes back to the dashboard: the window of the job falls behind it.
      await focusDashboard(app);
      // What a page of the dashboard can do: ask for the window, at the moment it chooses.
      await page.evaluate(() => {
        (
          window as unknown as { tillerlyDesktop: { actOnMachine: (action: string) => void } }
        ).tillerlyDesktop.actOnMachine('open_confirmation');
      });

      await expect(confirm).toBeDisabled();
      await expect(confirm).toBeEnabled();
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a paired machine, when Show the logs is asked and the system does not open them, then This machine says what the system said; opened, it says nothing more', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      await signInInApp(await dashboardOf(app));
      const page = await machineOf(app);
      await expect(machineStateOf(page)).toHaveText('Ready', { timeout: PAIRED_MS });
      const logs = page.getByRole('region', { name: 'Logs' });
      await answerOpenPath(app, 'Failed to open path');

      await logs.getByRole('button', { name: 'Show the logs' }).click();

      await expect(logs.getByRole('alert')).toHaveText(
        'The logs did not open: Failed to open path',
      );
      expect(await openedPathsBy(app)).toEqual([join(dataDirOf(home), 'fake-runner.log')]);

      await answerOpenPath(app, '');
      await logs.getByRole('button', { name: 'Show the logs' }).click();

      await expect(logs.getByRole('alert')).toHaveCount(0);
      expect(await openedPathsBy(app)).toHaveLength(2);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });

  test('Given a paired machine, when the system turns dark and light again, then the window of a confirmation follows it: the interface’s dark palette on its root and its card, then the light one (D148, D200)', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    seedPairedRunner(home, API_URL);
    const app = await launchFollowingSystem(home, API_URL);
    try {
      await stubDesktop(app);
      await setSystemTheme(app, 'light');
      askConfirmation(home, ASKED);
      const window = await confirmationOf(app);
      const root = window.locator('html');
      const confirmed = window.getByRole('list');
      await expect(confirmed).toBeVisible({ timeout: PAIRED_MS });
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

  test('Given Tillerly Desktop open, when the member starts it again with --url and another control plane, then no second app starts: the window of the one that runs asks that control plane from then on, never saved', async () => {
    const home = mkdtempSync('/tmp/tl-e2e-app-');
    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      const dashboard = await dashboardOf(app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      expect(await askedMe(dashboard)).toBe('answered');
      const windows = app.windows().length;

      // Electron started again on the same main process, which finds the app there and quits.
      await startAgain(home, OTHER_CONTROL_PLANE);
      // The Electron it started told the running one, and quit.
      await expect.poll(() => appsGiven(OTHER_CONTROL_PLANE), { timeout: STARTED_MS }).toBe(0);

      // The page's requests go to that control plane — the one the later start named —, which no name
      // server knows.
      await expect.poll(() => askedMe(dashboard), { timeout: STARTED_MS }).toBe('out of reach');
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
