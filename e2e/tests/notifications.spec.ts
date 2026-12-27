import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { PORTS } from '../stack/stack.constants';
import { resetDeveloperMutes, seedOpenedAction } from './support/notifications';
import type { HeardNotification } from './support/support.interface';
import { FakeRunner, forgetDeveloperRunner } from './support/runners';
import { cancelDevelopersQueuedSessions } from './support/runs';
import { signIn, StackApi } from './support/stack-api';
// The Runner app's notifications (D158) as the API sends them, with no app: the member pairs a
// `FakeRunner` on Settings › This machine, which opens the stream with its token; a human action written
// with its `HumanActionOpened` is told at the outbox's next pass — exactly `human_action`, the
// ticket, its first line, its link on Work, no count —, the link opens the item on Work, and a stream
// opened again does not hear it a second time (`ToldEventsUtils.tellOnce`). And
// the summary (D161): a human action open before the stream opens, which begins with `waiting`,
// Work as its link; `human_action` muted on the API, a stream opened again says nothing.

const REPOSITORY = 'acme/service-58';
const TICKET = 'ACME-458';

// The outbox delivers what it holds every minute: two passes, since one may take long while other
// specs' events wait in it — the item is written as the API writes it, not by the API, which would
// dispatch it at once.
const ONE_PASS_MS = 150_000;

// The dashboard as the API names it in its links (its dashboardUrl: 127.0.0.1 in development, as in
// the pairing's link), while the tests' browser signs in on localhost: the link's path is opened there.
const LINKED_DASHBOARD = `http://127.0.0.1:${PORTS.dashboard}`;

// A stream that says nothing for this long after it opened told no summary.
const QUIET_MS = 3_000;

// What the app heard of a kind: the summary of what waits comes first on a stream opened (D161), from
// whatever the other specs left open for the member.
const heardOf = (runner: FakeRunner, kind: HeardNotification['kind']): HeardNotification[] =>
  runner.heard.filter((notification) => notification.kind === kind);

// The Runner app's notifications (D158): the member pairs a Runner on Settings ›
// This machine, its app opens GET /api/runner/notifications with the Runner's token beside the jobs'
// stream, and a human action opened for them is told on it — its kind, its ticket, its words — with
// the link of its item on Work, which the browser opens; a stream that opens begins with the count of
// what waits (`waiting`, D161), and the member's mutes, kept by the API, leave out what they mute. The
// stack runs no Runner and no app:
// FakeRunner speaks the protocol, and the human action is written as the API's write writes it, with
// its HumanActionOpened in the outbox.
test.describe('The Runner app’s notifications: what waits for the member, told to their machine (D158)', () => {
  let runner: FakeRunner;

  test.beforeEach(async () => {
    await cancelDevelopersQueuedSessions();
    await forgetDeveloperRunner();
    runner = await FakeRunner.start();
  });

  test.afterEach(async () => {
    await runner.stop();
    await forgetDeveloperRunner();
    await resetDeveloperMutes();
  });

  // Signed in, a project imported and a Runner paired on Settings › This machine, its token claimed.
  const paired = async (page: Page, name: string): Promise<string> => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    const asked = await runner.askToPair(name);
    await page.goto(`/settings/runner?code=${asked.code}`);
    await page.getByRole('button', { name: 'Pair with this code' }).click();
    await expect(page.getByRole('main').getByText(name, { exact: true })).toBeVisible();
    await runner.claim(asked);
    return project.id;
  };

  test('Given a Runner the member paired, when a human action is opened for them, then its app hears it on its stream — human_action, the ticket, the first line as the title —, its link opens the item on Work, and a stream opened again does not hear it a second time', async ({
    page,
  }) => {
    test.setTimeout(ONE_PASS_MS + 60_000);
    const projectId = await paired(page, 'e2e-notified');
    const acme = await new StackApi(page).organizationTenant();
    await runner.listen();

    const id = await seedOpenedAction({
      projectId,
      ticketKey: TICKET,
      message: 'Open the pull request of ACME-458\nThe code host refused the resolver.',
    });

    await expect
      .poll(() => heardOf(runner, 'human_action'), { timeout: ONE_PASS_MS })
      .toHaveLength(1);
    expect(heardOf(runner, 'human_action')).toEqual([
      {
        kind: 'human_action',
        ticketKey: TICKET,
        title: 'Open the pull request of ACME-458',
        // Its link in its tenant's pages, which the frame opens there.
        link: `${LINKED_DASHBOARD}/t/${acme.id}/work/${id}`,
        count: null,
        // Whose work it is (D175): the member's organization.
        tenant: acme,
      },
    ]);
    await page.goto(new URL(heardOf(runner, 'human_action')[0]?.link ?? LINKED_DASHBOARD).pathname);
    await expect(
      page.getByRole('heading', { name: 'Open the pull request of ACME-458' }),
    ).toBeVisible();

    // Told once (ToldEventsUtils.tellOnce): a stream opened again begins with its summary, and the
    // human action already told is not heard a second time, on either stream.
    const summaries = heardOf(runner, 'waiting').length;
    await runner.listen();
    await expect.poll(() => heardOf(runner, 'waiting').length).toBeGreaterThan(summaries);
    await page.waitForTimeout(QUIET_MS);
    expect(heardOf(runner, 'human_action')).toHaveLength(1);
  });

  test('Given a human action open for the member while their app was off, when its stream opens, then it begins with waiting — how many things wait, Work as the link, which the browser opens —; with human actions muted on the API, a stream opened again says nothing', async ({
    page,
  }) => {
    const projectId = await paired(page, 'e2e-summed-up');
    const acme = await new StackApi(page).organizationTenant();
    // Its own words, so that the items of an earlier run do not answer for it.
    const waiting = `Waiting since the app was off ${randomUUID().slice(0, 8)}`;
    await seedOpenedAction({ projectId, ticketKey: 'ACME-459', message: waiting });

    await runner.listen();

    await expect.poll(() => heardOf(runner, 'waiting')).toHaveLength(1);
    const [summary] = heardOf(runner, 'waiting');
    expect(summary).toEqual({
      kind: 'waiting',
      ticketKey: null,
      title: null,
      link: `${LINKED_DASHBOARD}/t/${acme.id}/work`,
      count: expect.any(Number),
      // One summary per tenant of the person, each named (D175): the organization's here.
      tenant: acme,
    });
    expect(summary?.count).toBeGreaterThanOrEqual(1);
    await page.goto(new URL(summary?.link ?? LINKED_DASHBOARD).pathname);
    await expect(page.getByRole('link', { name: waiting })).toBeVisible();

    expect(await runner.mute(['human_action', 'session_failed'])).toEqual([
      'human_action',
      'session_failed',
    ]);
    await runner.listen();
    await page.waitForTimeout(QUIET_MS);

    expect(heardOf(runner, 'waiting')).toHaveLength(1);
  });
});
