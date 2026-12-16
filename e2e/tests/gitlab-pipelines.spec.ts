import { expect, test } from './support/answers';
import { seedBuilderTicket } from './support/builder';
import { chooseConnector } from './support/connectors';
import { queuedFollowUpOf } from './support/runs';
import { fakeVendors, signIn, StackApi } from './support/stack-api';
import { seedTicket } from './support/tickets';

// GitLab CI as a CI provider (D162, D166): the GitLab card's token passing its four checks, and a
// failed push pipeline on a merge request's head commit — a later green pipeline of another source
// not clearing it — offering Fix the build, whose session is prepared with GitLab's MCP server
// until it waits for a Runner.

// A project of the fake GitLab no other spec imports, in a group of a group.
const PROJECT = 'acme/platform/settlements';
const KEY = 'E2E-GL-RED';
// The merge request's head commit, as GitLab names it: 40 characters.
const HEAD = 'abc8888'.padEnd(40, '0');

// The build sync ticks every minute from the API's start: one tick, and room for the page's refresh.
const ONE_TICK_MS = 2 * 60_000;

// GitLab CI as a CI provider (D162): the pipelines of a merge request's head commit, read with
// the GitLab card's one token over REST, are the ticket's builds, one per source; a failed
// one is red, and its ticket's Fix the build session is prepared with GitLab's MCP server.
test.describe('GitLab CI: a red pipeline on a merge request, and its Fix the build', () => {
  test('Given an enabled project on GitLab, when the member tests the GitLab card’s token, then its four checks pass: the merge requests, the issues, the pipelines and the agents’ MCP server (D166)', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitLab();
    const [project] = await api.importRepositories([PROJECT], 'gitlab');
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'GitLab');
    await detail.getByRole('button', { name: 'Test' }).click();

    // Which enabled project each check reads depends on what other specs enabled: that each check
    // passed is what it proves.
    const outcome = detail.getByText(/Can read the pipelines of acme\//).first();
    await expect(outcome).toBeVisible();
    // Below the card's words in its detail: brought into view, as the member scrolls to read it.
    await outcome.scrollIntoViewIfNeeded();
    await expect(outcome).toContainText(/Can read the merge requests of acme\//);
    await expect(outcome).toContainText("Can read GitLab's issues as");
    await expect(outcome).toContainText("The agents can use GitLab's MCP server: 5 tools");
  });

  test('Given a ticket whose merge request on GitLab has a failed push pipeline and a later green merge request pipeline on its head commit, when the build sync ticks, then the member is offered Fix the build on it; and the session it queues is prepared until it waits for a Runner', async ({
    page,
  }) => {
    test.setTimeout(ONE_TICK_MS + 60_000);
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitLab();
    const [project] = await api.importRepositories([PROJECT], 'gitlab');
    // A resolver's session needs an enabled project with its tickets on a tracker.
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await api.ticketsOnJira(project.id, 'E2E');

    await seedTicket({
      key: KEY,
      projectId: project.id,
      status: 'pr_open',
      branch: 'fix/E2E-GL-RED',
      pullRequestId: 4,
      headCommit: HEAD,
    });
    // Its Builder ticket, at its pull request, its CI awaiting the builds of that commit.
    const builderTicketId = await seedBuilderTicket({
      key: KEY,
      summary: 'Red on GitLab',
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
        repo: PROJECT,
        id: 4,
        title: 'Red on GitLab',
        branch: 'fix/E2E-GL-RED',
        state: 'opened',
        createdOn: new Date().toISOString(),
        headCommit: HEAD,
      },
      'gitlab',
    );
    // The push's pipeline failed; the merge request's, a pipeline of its own, passed after it, and a
    // later push's was skipped. Each source is its own pipeline: the green one does not clear the red.
    await fakeVendors.putPipeline({
      project: PROJECT,
      id: 7301,
      iid: 31,
      sha: HEAD,
      status: 'failed',
      source: 'push',
    });
    await fakeVendors.putPipeline({
      project: PROJECT,
      id: 7302,
      iid: 32,
      sha: HEAD,
      status: 'success',
      source: 'merge_request_event',
    });
    await fakeVendors.putPipeline({
      project: PROJECT,
      id: 7303,
      iid: 33,
      sha: HEAD,
      status: 'skipped',
      source: 'push',
    });

    // The page of its Builder ticket as the member opens it again, until the build sync read the
    // red pipeline: CI failed, and its card offers Fix the build.
    const ask = page.getByRole('region', { name: 'CI failed' });
    await expect(async () => {
      await page.goto(`/builder/${builderTicketId}`);
      await expect(ask.getByRole('button', { name: 'Fix the build' })).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: ONE_TICK_MS, intervals: [10_000] });

    await ask.getByRole('button', { name: 'Fix the build' }).click();
    await expect(page.getByText(`A resolver session on ${KEY} is queued`)).toBeVisible();

    // The session as the member opens it: the dispatch prepared it — GitLab's MCP server among its
    // connectors, with the card's token — and found what it waits for, the stack having no Runner.
    await page.goto(`/runs/${await queuedFollowUpOf(KEY)}`);
    await expect(page.getByRole('alert').filter({ hasText: /^Waiting/ })).toContainText(
      'has no Runner paired: pair one on Settings › This machine',
    );
  });
});
