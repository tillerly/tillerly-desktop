import { expect, test } from './support/answers';
import { seedBuilderTicket } from './support/builder';
import { chooseConnector, connectorRowOf } from './support/connectors';
import { queuedFollowUpOf } from './support/runs';
import { fakeVendors, signIn, StackApi } from './support/stack-api';
import { seedTicket } from './support/tickets';

// Buildkite as a CI provider (D163): a red build of a pipeline that names its repository by its
// host's SSH endpoint is the ticket's — its CI failed, Fix the build offered, the session it queues
// prepared with no Buildkite MCP server —; and one connector reads the builds and the logs, its
// help asking for both scopes.

// A repository of the fake Bitbucket no other spec imports: its project's remote is the code host's
// own, https://bitbucket.org/acme/service-12.git.
const REPOSITORY = 'acme/service-12';
// The same repository as its Buildkite pipeline declares it: on the SSH endpoint of its host.
const PIPELINE_REPOSITORY = 'git@ssh.bitbucket.org:acme/service-12.git';
const KEY = 'E2E-BK-RED';
// The pull request's head commit, as Bitbucket abbreviates it and in full.
const SHORT_HEAD = 'bcd1212';
const HEAD = SHORT_HEAD.padEnd(40, '0');

// The build sync ticks every minute from the API's start: one tick, and room for the page's refresh.
const ONE_TICK_MS = 2 * 60_000;

// Buildkite as a CI provider: a build on a pull request's head commit is the ticket's when its
// pipeline builds the project's repository, however the pipeline writes that remote — here on the
// host's SSH endpoint, where the project has the host itself. Read as another repository's, the red
// build was dropped: the CI Step waited for ever, and nothing offered Fix the build.
test.describe('Buildkite: a red build of a pipeline that names its repository by its host’s SSH endpoint', () => {
  test('Given a ticket whose pull request on Bitbucket has a failed Buildkite build on its head commit, its pipeline’s repository on ssh.bitbucket.org, when the build sync ticks, then its CI failed and the member is offered Fix the build, which queues a resolver session', async ({
    page,
  }) => {
    test.setTimeout(ONE_TICK_MS + 60_000);
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectBuildkite();
    const [project] = await api.importRepositories([REPOSITORY]);
    // A resolver's session needs an enabled project with its tickets on a tracker.
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await api.ticketsOnJira(project.id, 'E2E');

    await seedTicket({
      key: KEY,
      projectId: project.id,
      status: 'pr_open',
      branch: 'fix/E2E-BK-RED',
      pullRequestId: 12,
      headCommit: HEAD,
    });
    // Its Builder ticket, at its pull request, its CI awaiting the builds of that commit.
    const builderTicketId = await seedBuilderTicket({
      key: KEY,
      summary: 'Red on Buildkite',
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
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 12,
      title: 'Red on Buildkite',
      branch: 'fix/E2E-BK-RED',
      state: 'OPEN',
      createdOn: new Date().toISOString(),
      headCommit: SHORT_HEAD,
    });
    await fakeVendors.putBuild({
      id: 'e2e-bk-red-1940',
      pipeline: 'service-12',
      repository: PIPELINE_REPOSITORY,
      number: 1940,
      commit: HEAD,
      state: 'failed',
    });

    // The page of its Builder ticket as the member opens it again, until the build sync read the
    // red build: CI failed, and its card offers Fix the build.
    const ask = page.getByRole('region', { name: 'CI failed' });
    await expect(async () => {
      await page.goto(`/builder/${builderTicketId}`);
      await expect(ask.getByRole('button', { name: 'Fix the build' })).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: ONE_TICK_MS, intervals: [10_000] });

    await ask.getByRole('button', { name: 'Fix the build' }).click();
    await expect(page.getByText(`A resolver session on ${KEY} is queued`)).toBeVisible();

    // The session as the member opens it: the dispatch prepared it — it needs the Buildkite
    // connector, whose token reads the builds and the logs over REST (D163), no vendor MCP server —
    // and found what it waits for, the stack having no Runner. Its logs are read through the workflow
    // server's own list_ci_jobs and read_ci_log, not a buildkite-mcp connector.
    await page.goto(`/runs/${await queuedFollowUpOf(KEY)}`);
    await expect(page.getByRole('alert').filter({ hasText: /^Waiting/ })).toContainText(
      'has no Runner paired: pair one on Settings › This machine',
    );
  });
});

// One Buildkite connector reads the builds and the logs over REST (D163): the Buildkite MCP
// connector is gone from the catalogue, and Buildkite's help asks for the scope its logs need.
test.describe('Buildkite: one connector for its builds and its logs (D163)', () => {
  test('Given Settings › Connectors, when the member opens Buildkite’s detail, then its help asks for read_builds and read_build_logs, and no Buildkite MCP connector is listed', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'Buildkite');
    await expect(detail).toContainText('read_builds');
    await expect(detail).toContainText('read_build_logs');
    // The organization's API URL wraps inside the pane: it ran past its edge, cut, before.
    const address = await detail
      .locator('code', { hasText: 'https://api.buildkite.com/v2/organizations' })
      .boundingBox();
    const pane = await detail.boundingBox();
    expect(address).not.toBeNull();
    expect((address?.x ?? 0) + (address?.width ?? 0)).toBeLessThanOrEqual(
      (pane?.x ?? 0) + (pane?.width ?? 0),
    );
    await expect(connectorRowOf(page, 'Buildkite')).toHaveCount(1);
    await expect(connectorRowOf(page, 'Buildkite MCP')).toHaveCount(0);
  });
});
