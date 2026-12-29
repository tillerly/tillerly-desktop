import { randomUUID } from 'node:crypto';
import { expect, test } from './support/answers';
import { forgetHarnessReport, seedHarnessReport } from './support/connectors';
import { FakeRunner, forgetDeveloperRunner } from './support/runners';
import {
  cancelDevelopersQueuedSessions,
  DISPATCH_PASS_MS,
  seedRunningSession,
} from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type { PlanRow } from './support/support.interface';

// The member's Runner on its stream (D194), driven in the browser as the member would, its Runner a
// fake on the API's routes: Save and list on Settings › Projects written on its stream with the page's
// tenant and its answer listed; a session it holds — reported by its hello, as after the API started
// again — stopped from the session's page, the cancel written on its stream; its stream closed, the
// folder listed no more, the page saying the Runner is not connected. A planner's job handed to it
// names its project with no SSH key: the machine's git login (D83).

// The member's folder, as their Runner names it: no disk is read, the Runner is faked.
const FOLDER = '/e2e/linked-repos';

// A repository no other spec imports: the plan whose job the Runner hears is on its project.
const KEYLESS_REPOSITORY = 'acme/service-39';

test.describe('The Runner on its stream: what a page asks of it, a session stopped on it, and its absence (D194)', () => {
  let runner: FakeRunner;

  test.beforeEach(async () => {
    // A queued session of the member's would be handed to the Runner once it says hello.
    await cancelDevelopersQueuedSessions();
    await forgetDeveloperRunner();
    runner = await FakeRunner.start();
  });

  test.afterEach(async ({ page }) => {
    const api = new StackApi(page);
    await api.write('PUT', '/projects/source', { source: 'code_host' });
    await api.write('PATCH', '/workspace', { reposRoot: null });
    await runner.stop();
    await forgetDeveloperRunner();
    await forgetHarnessReport();
  });

  test('Given the member’s Runner on its stream, holding a session, when the member lists their folder and stops the session, then the Runner hears the scan with the page’s tenant and the cancel of its session; once its stream is gone, the folder is listed no more and the page says the Runner is not connected', async ({
    page,
  }) => {
    const repository = `linked-${randomUUID().slice(0, 8)}`;
    const session = { id: randomUUID(), runToken: randomUUID() };
    await signIn(page);
    const api = new StackApi(page);
    const asked = await runner.askToPair('e2e-linked');
    await api.write('PUT', '/runners/mine', { code: asked.code });
    await runner.claim(asked);
    await seedRunningSession(session);
    await runner.connect([{ runId: session.id, runToken: session.runToken }]);
    await api.write('PUT', '/projects/source', { source: 'folder' });
    const tenantId = await api.organizationTenantId();

    // Save and list: the scan is written on the Runner's stream, with the tenant whose page asked it.
    await page.goto('/settings/projects');
    const folder = page.getByRole('textbox', { name: 'Repositories folder' });
    await folder.fill(FOLDER);
    // The folder typed still there when Save is pressed: a section drawn again once it loaded lost it
    // once, and the scan was never asked.
    await expect(folder).toHaveValue(FOLDER);
    await page.getByRole('button', { name: 'Save and list repositories' }).click();
    await expect.poll(() => runner.heardOf('scan').length).toBe(1);
    const [scan] = runner.heardOf('scan');
    expect(scan.tenantId).toBe(tenantId);

    // Its answer to that ask: the page says what the listing found.
    await runner.listFolder(
      {
        root: FOLDER,
        repositories: [
          {
            name: repository,
            path: `${FOLDER}/${repository}`,
            remoteUrl: `git@bitbucket.org:acme/${repository}.git`,
            baseBranch: 'main',
          },
        ],
      },
      tenantId,
      scan.askedAt ?? null,
    );
    await expect(page.getByText(`Found 1 repository in ${FOLDER}: 1 new.`)).toBeVisible();

    // The session it holds, followed again from its hello: Stop writes the cancel on its stream.
    await page.goto(`/runs/${session.id}`);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page
      .getByRole('alertdialog', { name: 'Stop this session?' })
      .getByRole('button', { name: 'Stop session' })
      .click();
    await expect.poll(() => runner.heardOf('cancel')).toEqual([{ runId: session.id }]);
    await runner.stopped(session.id);

    // Its stream closed: the page saves the folder and asks no Runner — its save answered before the
    // stream is read again —, and says why, in a browser's words: open Tillerly Desktop on the machine
    // (the application's own window says instead that Tillerly gets this machine ready by itself).
    runner.disconnect();
    await page.goto('/settings/projects');
    await expect(
      page.getByText(
        'Your machine is not connected: open Tillerly Desktop on it to list the folder.',
      ),
    ).toBeVisible();
    await expect(page.getByText(/Tillerly gets it ready by itself/)).toHaveCount(0);
    const saved = page.waitForResponse(
      (answer) => answer.url().endsWith('/workspace') && answer.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Save and list repositories' }).click();
    expect((await saved).ok()).toBe(true);
    await expect(page.getByRole('button', { name: 'Save and list repositories' })).toBeEnabled();
    expect(runner.heardOf('scan')).toHaveLength(1);
  });

  test('Given the member’s Runner on its stream and a plan of a project of the code host, when its planner’s turn is handed to the Runner, then the job names the project with no SSH key — its git runs with the machine’s login — and the member stops it from the session’s page', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const asked = await runner.askToPair('e2e-login');
    await api.write('PUT', '/runners/mine', { code: asked.code });
    await runner.claim(asked);
    await runner.connect();
    // Claude Code ready on its machine, as its Runner last reported it: the fake's hello reports no
    // harness, and a session whose harness is not ready is never handed to the Runner.
    await seedHarnessReport([]);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([KEYLESS_REPOSITORY]);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    const plan = await api.create<PlanRow>('/plans', {
      title: `Refunds by the machine's login ${Date.now()}`,
      projectIds: [project.id],
      brief: 'When an invoice is refunded, write the refund in the ledger.',
    });
    const sessionId = plan.activeRun?.id ?? '';

    // Its job on the Runner's stream: the plan's repository, cloned with the machine's git login
    // until a project is bound to a code host account (T2).
    await expect
      .poll(() => runner.heardOf('job').map((job) => job.runId), { timeout: DISPATCH_PASS_MS })
      .toContain(sessionId);
    await runner.accepted(sessionId);
    const job = runner.heardOf('job').find((heard) => heard.runId === sessionId);
    expect(job?.workspace?.kind).toBe('plan');
    expect(job?.workspace?.repositories).toHaveLength(1);
    expect(job?.workspace?.repositories?.[0]?.cloneUrl).toMatch(/acme\/service-39\.git$/);
    expect(job?.workspace?.repositories?.[0]?.sshKeyPath).toBeNull();

    // Stopped from its page: the cancel written on its stream, its end reported.
    await page.goto(`/runs/${sessionId}`);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page
      .getByRole('alertdialog', { name: 'Stop this session?' })
      .getByRole('button', { name: 'Stop session' })
      .click();
    await expect.poll(() => runner.heardOf('cancel')).toEqual([{ runId: sessionId }]);
    await runner.stopped(sessionId);
  });
});
