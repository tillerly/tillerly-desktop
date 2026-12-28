import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import {
  endSeededSession,
  seedAnotherPermissionRequest,
  seedPermissionRequest,
  seedSessionTickets,
} from './support/permission-requests';
import { FakeRunner, forgetDeveloperRunner } from './support/runners';
import { cancelDevelopersQueuedSessions, seedRunningSession } from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type { PermissionRequestRow, RefusalRow } from './support/support.interface';

// The Permission requests (D154): a running session of the member's asks to run a command
// outside the sandbox; the dialog shows it on whatever page they are, they answer Always, the rule it
// wrote is on Policies for the Resolver, and the session's page says how it was answered. Answered
// elsewhere meanwhile, the dialog moves to the next; put aside by Later, the sidebar brings it back.

// The dialog, on any page of the frame.
const dialogOf = (page: Page) =>
  page.getByRole('alertdialog', { name: 'A session asks for permission' });

// Its own each run: the stack's database outlives a run.
const commandOf = (tail: string, what: string) =>
  `gcloud auth print-${what}-token --project e2e-${tail}`;

// The project the tickets of a session are claimed on.
const REPOSITORY = 'acme/service-58';

test.describe('Permission requests: a session asks its member (D154)', () => {
  // The sessions a test seeded, ended whatever it came to: none is left running for the specs after,
  // whose pages the dialog would cover.
  let seeded: string[] = [];

  test.afterEach(async () => {
    await Promise.all(seeded.map((runId) => endSeededSession(runId)));
    seeded = [];
  });

  test('Given a resolver’s session asking to run a command outside the sandbox, when the member answers Always in the dialog, then it closes, a second answer is refused, Policies lists the rule for the Resolver until it is removed, and the session’s page says Allowed always', async ({
    page,
  }) => {
    const tail = randomUUID().slice(0, 8);
    const runId = `e2e-permission-${tail}`;
    const requestId = randomUUID();
    const command = commandOf(tail, 'access');
    seeded = seeded.concat(runId);
    await seedPermissionRequest({ runId, requestId, target: command });
    await signIn(page);
    const api = new StackApi(page);

    // The dialog, on Work: the session, the command whole, the warning, and what Always writes.
    await page.goto('/work');
    const dialog = dialogOf(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/^Resolver 1 · asked /)).toBeVisible();
    await expect(dialog.getByText(command, { exact: true })).toBeVisible();
    await expect(
      dialog.getByText(
        'Outside the sandbox this command reaches every file and every host of your machine.',
      ),
    ).toBeVisible();
    await expect(
      dialog.getByText(
        'Always adds a rule to your Policy: the Resolver runs exactly this command.',
      ),
    ).toBeVisible();

    // Always: the toast says the machine confirms it next, the dialog closes.
    await dialog.getByRole('button', { name: 'Always' }).click();
    await expect(page.getByText('Allowed always: the rule is in your Policy.')).toBeVisible();
    await expect(page.getByText('Confirm it on your machine, where Tillerly asks.')).toBeVisible();
    await expect(dialog).toHaveCount(0);

    // An answer is taken once.
    const again = await api.attempt('POST', `/permission-requests/${requestId}/answer`, {
      answer: 'deny',
    });
    expect(again.status()).toBe(409);
    expect(((await again.json()) as RefusalRow).code).toBe('PERMISSION_REQUEST_ANSWERED');

    // The session asks the same command again, and Always is answered again: the rule exists, so its
    // insert meets policy_rules_member_target_key, passed over in the answer's transaction (never a
    // failure), and the Policy keeps the one rule (NO_SKIP_DUPLICATES).
    await seedAnotherPermissionRequest({ runId, requestId: randomUUID(), target: command });
    await page.reload();
    await expect(dialog.getByText(command, { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Always' }).click();
    await expect(page.getByText('Allowed always: the rule is in your Policy.')).toBeVisible();
    await expect(dialog).toHaveCount(0);

    // The session's page: both requests, each answered Always.
    await page.goto(`/runs/${runId}`);
    const requests = page.getByRole('list', { name: 'Permission requests' });
    const asked = requests.getByRole('listitem').filter({ hasText: command });
    await expect(asked).toHaveCount(2);
    await expect(asked.getByText('Allowed always')).toHaveCount(2);

    // Policies, from the sidebar: the command in the Resolver's tab, the member's, removable.
    await page
      .locator('[data-sidebar="sidebar"]')
      .getByRole('link', { name: 'Policies', exact: true })
      .click();
    await expect(page.getByRole('tab', { name: /Resolver/, selected: true })).toBeVisible();
    const commands = page.getByRole('region', { name: 'Commands outside the sandbox' });
    await expect(commands.getByRole('listitem').filter({ hasText: command })).toHaveCount(1);

    // Removed, so that the member's Policy does not grow with every run of the suite.
    await commands.getByRole('button', { name: `Remove ${command}` }).click();
    await page
      .getByRole('alertdialog', { name: 'Remove this rule?' })
      .getByRole('button', { name: 'Remove' })
      .click();
    await expect(commands.getByRole('listitem').filter({ hasText: command })).toHaveCount(0);
  });

  test('Given two requests waiting, when the first is answered elsewhere, then the dialog moves to the second; put aside by Later, the sidebar’s line brings it back, and Once answers it', async ({
    page,
  }) => {
    const tail = randomUUID().slice(0, 8);
    const runId = `e2e-permission-${tail}`;
    const first = { id: randomUUID(), target: commandOf(tail, 'first') };
    const second = { id: randomUUID(), target: commandOf(tail, 'second') };
    seeded = seeded.concat(runId);
    await seedPermissionRequest({ runId, requestId: first.id, target: first.target });
    await seedAnotherPermissionRequest({ runId, requestId: second.id, target: second.target });
    await signIn(page);
    const api = new StackApi(page);

    // The oldest first, one of two.
    await page.goto('/work');
    const dialog = dialogOf(page);
    await expect(dialog.getByText(first.target, { exact: true })).toBeVisible();
    await expect(dialog.getByText('1 of 2')).toBeVisible();

    // Answered elsewhere — another tab, through the API —: the next read moves the dialog on.
    const answered = await api.create<PermissionRequestRow>(
      `/permission-requests/${first.id}/answer`,
      { answer: 'deny' },
    );
    expect(answered).toMatchObject({ status: 'denied', answer: 'deny' });
    await expect(dialog.getByText(second.target, { exact: true })).toBeVisible();
    await expect(dialog.getByText('1 of 2')).toHaveCount(0);

    // Later: the dialog closes; the sidebar's line under the Runner counts what waits, and opens it.
    await dialog.getByRole('button', { name: 'Later' }).click();
    await expect(dialog).toHaveCount(0);
    await page
      .getByRole('button', { name: '1 Permission request waits for you: answer it' })
      .click();
    await expect(dialog.getByText(second.target, { exact: true })).toBeVisible();

    // Once.
    await dialog.getByRole('button', { name: 'Once' }).click();
    await expect(page.getByText('Allowed once.')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    const pending = await api.get<PermissionRequestRow[]>('/permission-requests?status=pending');
    expect(pending.map((request) => request.runId)).not.toContain(runId);
  });
});

// The ticket a request is announced with: the one its session is on (SessionTicketUtils), never the
// first of the run's tickets, which are sorted. The member's Runner — FakeRunner, paired — holds the
// session and posts the request as its outbox does, so that the API announces it (a request seeded
// straight into permission_requests announces nothing); its app's stream hears it.
test.describe('Permission requests: announced on the ticket the session is on', () => {
  let runner: FakeRunner;
  let seeded: string[] = [];

  test.beforeEach(async () => {
    await cancelDevelopersQueuedSessions();
    await forgetDeveloperRunner();
    runner = await FakeRunner.start();
  });

  test.afterEach(async () => {
    await Promise.all(seeded.map((runId) => endSeededSession(runId)));
    seeded = [];
    await runner.stop();
    await forgetDeveloperRunner();
  });

  test('Given a resolver’s session that pushed one ticket and is on the next, second alphabetically, when its Runner posts a Permission request, then the member’s app hears it on the ticket in progress, and the dialog lists both tickets', async ({
    page,
  }) => {
    const tail = randomUUID().slice(0, 8).toUpperCase();
    const pushed = `PRQ${tail}-1`;
    const inProgress = `PRQ${tail}-2`;
    const session = { id: `e2e-permission-${tail.toLowerCase()}`, runToken: randomUUID() };
    const command = commandOf(tail.toLowerCase(), 'current');
    seeded = seeded.concat(session.id);
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    const asked = await runner.askToPair('e2e-permission-ticket');
    await api.write('PUT', '/runners/mine', { code: asked.code });
    await runner.claim(asked);

    // The session pushed the first ticket last — the last changed — and is still on the second.
    await seedRunningSession(session);
    await seedSessionTickets({
      runId: session.id,
      projectId: project.id,
      tickets: [
        { key: pushed, status: 'pushed', changedMinutesAgo: 1 },
        { key: inProgress, status: 'in_progress', changedMinutesAgo: 10 },
      ],
    });
    await runner.connect([{ runId: session.id, runToken: session.runToken }]);
    await runner.listen();

    await runner.askPermission(session.id, {
      id: randomUUID(),
      kind: 'command',
      target: command,
      detail: null,
    });

    // Its app hears it at once, on the ticket in progress.
    const heardRequest = () =>
      runner.heard.filter(
        (notification) =>
          notification.kind === 'permission_request' && notification.link.includes(session.id),
      );
    await expect.poll(() => heardRequest().length).toBe(1);
    expect(heardRequest()[0]?.ticketKey).toBe(inProgress);

    // The dialog still names every ticket of the session.
    await page.goto('/work');
    const dialog = dialogOf(page);
    await expect(dialog.getByText(command, { exact: true })).toBeVisible();
    await expect(dialog.getByText(new RegExp(`${pushed}.*${inProgress}`))).toBeVisible();
  });
});
