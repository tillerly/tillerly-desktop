import { expect, test } from './support/answers';
import { seedBuilderTicket } from './support/builder';
import { queuedFollowUpOf } from './support/runs';
import { fakeVendors, signIn, StackApi } from './support/stack-api';
import { seedTicket } from './support/tickets';

// GitHub Actions as a CI provider (D129): a failed workflow run on a pull request's head commit,
// read with the GitHub card's token, is the ticket's red build; the member is offered Fix the
// build, and the session it queues is prepared with GitHub's MCP server until it waits for a
// Runner.

// A repository of the fake GitHub no other spec imports.
const REPOSITORY = 'acme/checkout';
const KEY = 'E2E-GH-RED';
// The pull request's head commit, as GitHub names it: 40 characters.
const HEAD = 'abc7777'.padEnd(40, '0');

// The build sync ticks every minute from the API's start: one tick, and room for the page's refresh.
const ONE_TICK_MS = 2 * 60_000;

// GitHub Actions as a CI provider (D129): a workflow run on a pull request's head commit, read with
// the GitHub card's one token over REST, is the ticket's build; a failed one is red, and its ticket's
// Fix the build session is prepared with GitHub's MCP server.
test.describe('GitHub Actions: a red workflow run on a pull request, and its Fix the build', () => {
  test('Given a ticket whose pull request on GitHub has a failed workflow run on its head commit, when the build sync ticks, then the member is offered Fix the build on it; and the session it queues is prepared until it waits for a Runner', async ({
    page,
  }) => {
    test.setTimeout(ONE_TICK_MS + 60_000);
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitHub();
    const [project] = await api.importRepositories([REPOSITORY], 'github');
    // A resolver's session needs an enabled project with its tickets on a tracker.
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await api.ticketsOnJira(project.id, 'E2E');

    await seedTicket({
      key: KEY,
      projectId: project.id,
      status: 'pr_open',
      branch: 'fix/E2E-GH-RED',
      pullRequestId: 7,
      headCommit: HEAD,
    });
    // Its Builder ticket, at its pull request, its CI awaiting the builds of that commit.
    const builderTicketId = await seedBuilderTicket({
      key: KEY,
      summary: 'Red on GitHub',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: {
        plan: { state: 'done', detail: {} },
        publish: { state: 'skipped', detail: {} },
        resolve: { state: 'done', detail: {} },
        pull_request: { state: 'waiting', detail: {} },
        ci: { state: 'waiting', detail: { commit: HEAD } },
      },
    });
    await fakeVendors.putPullRequest(
      {
        repo: REPOSITORY,
        id: 7,
        title: 'Red on GitHub',
        branch: 'fix/E2E-GH-RED',
        state: 'OPEN',
        createdOn: new Date().toISOString(),
        headCommit: 'abc7777',
      },
      'github',
    );
    // A run of the same workflow skipped, and one failed: the failed one is the build that counts.
    await fakeVendors.putRun({
      repo: REPOSITORY,
      id: 9001,
      path: '.github/workflows/ci.yml',
      runNumber: 41,
      headSha: HEAD,
      status: 'completed',
      conclusion: 'skipped',
    });
    await fakeVendors.putRun({
      repo: REPOSITORY,
      id: 9002,
      path: '.github/workflows/ci.yml',
      runNumber: 42,
      headSha: HEAD,
      status: 'completed',
      conclusion: 'failure',
    });

    // The page of its Builder ticket as the member opens it again, until the build sync read the
    // red run: CI failed, and its card offers Fix the build.
    const ask = page.getByRole('region', { name: 'CI failed' });
    await expect(async () => {
      await page.goto(`/builder/${builderTicketId}`);
      await expect(ask.getByRole('button', { name: 'Fix the build' })).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: ONE_TICK_MS, intervals: [10_000] });

    await ask.getByRole('button', { name: 'Fix the build' }).click();
    await expect(page.getByText(`A resolver session on ${KEY} is queued`)).toBeVisible();

    // The session as the member opens it: the dispatch prepared it — GitHub's MCP server among its
    // connectors, with the card's token — and found what it waits for, the stack having no Runner.
    await page.goto(`/runs/${await queuedFollowUpOf(KEY)}`);
    await expect(page.getByRole('alert').filter({ hasText: /^Waiting/ })).toContainText(
      'has no Runner paired: pair one on Settings › This machine',
    );
  });
});
