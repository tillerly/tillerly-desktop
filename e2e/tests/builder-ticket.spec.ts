import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { planExists, seedBuilderTicket, seedLeftBuilderPlan, TICKET_PAGE } from './support/builder';
import {
  removeBuilderTicket,
  seedBuilderTicket,
  START_WORKFLOW,
  startDetailOf,
  startRowOf,
  TICKET_PAGE,
} from './support/builder';
import {
  DISPATCH_PASS_MS,
  disabledProjectWaitOf,
  queuedFollowUpOf,
  RUNNER_WAIT,
  sessionWaitOf,
  seedSessionLog,
} from './support/runs';
import { seedStoppedSession } from './support/session-stops';
import { seedTicket } from './support/tickets';
import { WORK } from './support/work';
import { fakeVendors, signIn, StackApi } from './support/stack-api';
import type {
  BuilderTicketRow,
  PlanRow,
  ProjectRow,
  SeededStep,
} from './support/support.interface';
import { inATenant } from './support/tenant-pages';

// The page of a Builder ticket in the states a Runner and a code host would bring it to, put in the
// database: its rail, its stream, its ask card, its Checks and Run tabs and QA done; Read the
// comments on a ticket waiting on its reviewers, its resolve Step queued while that session waits
// for its machine (D219) and its key linked to its tracker; Reassign and Cancel in its menu — the
// ticket cancelled offered again on Start Workflow —, a cancel refused on a
// ticket merged while it waited for an answer (D63); the groups of the
// sidebar's list; its detail pane's width kept (D143), a sheet on a narrow window; and a key whose
// Builder plan a failed cancel left, started again.

// A repository no other spec imports: the Builder tickets of these tests are put on its project.
const REPOSITORY = 'acme/service-46';

// The session the resolve Step of a ticket worked in, and the commit its build and QA are about.
const SESSION_ID = 'e2e-builder-session';
const COMMIT = 'a1b2c3d4e5f6a7b8';

// The ticket the member cancels: the fake Jira's, which builder.spec starts afterwards.
const CANCELLED_KEY = 'ACME-101';

const DONE: SeededStep = { state: 'done', detail: {} };
const SKIPPED: SeededStep = { state: 'skipped', detail: {} };
const RUNNING: SeededStep = { state: 'running', detail: {} };
const IN_REVIEW: SeededStep = { state: 'waiting', detail: {} };

// The member signed in, with the project the tickets are put on.
const projectOf = async (page: Page): Promise<ProjectRow> => {
  await signIn(page);
  const api = new StackApi(page);
  await api.connectBitbucket();
  const [project] = await api.importRepositories([REPOSITORY]);
  return project;
};

// The tokens of the palette (D148) a test reads back from the page's theme.
type PaletteToken = 'success' | 'selected';

// The colour a token paints a background with, in the page's theme as the browser resolves it.
const paintOf = (page: Page, token: PaletteToken): Promise<string> =>
  page.evaluate((name) => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = `var(--${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);

// The first line the dispatch writes into a resolver session's log (RunLogLinesUtils.starting).
const STARTING_LINE = 'Resolver 1 starting on service-46 with sonnet · implements ACME-201';

// A ticket whose pull request is open on the reviewers, nobody at work on it: Waiting on others.
const waitingTicket = (projectId: string, key: string) =>
  seedBuilderTicket({
    key,
    summary: `Waiting ticket ${key}`,
    projectId,
    status: 'active',
    planId: null,
    steps: { plan: DONE, publish: SKIPPED, resolve: DONE, pull_request: IN_REVIEW },
  });

// The page of a Builder ticket: what the stack brings a ticket to by itself is driven in
// builder.spec.ts; here, the states a Runner and a code host would have brought it to, put in the
// database.
test.describe('The page of a Builder ticket', () => {
  test('Given a ticket whose build is green and whose resolver pushed, when the member opens it, then its done Steps are green on the rail and it is the sidebar’s active entry, the stream condenses the resolver’s session, the ask card offers QA done, the Checks and Run tabs say the commit and the session, QA done ends the ask, and the session’s page shows the line the stream leaves out', async ({
    page,
  }) => {
    const project = await projectOf(page);
    await seedSessionLog({
      id: SESSION_ID,
      lines: [
        { kind: 'system', message: STARTING_LINE },
        { kind: 'text', message: 'I read the export first.\nThen the CSV writer.' },
        { kind: 'tool', message: 'Bash: npm test' },
        { kind: 'tool_error', message: 'npm test: 1 failed' },
        { kind: 'result', message: 'Pushed the branch' },
      ],
    });
    const id = await seedBuilderTicket({
      key: 'ACME-201',
      summary: 'Add the CSV export to the invoices list',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: {
        plan: DONE,
        publish: SKIPPED,
        resolve: { state: 'done', detail: { runId: SESSION_ID } },
        pull_request: IN_REVIEW,
        ci: { state: 'done', detail: { commit: COMMIT } },
        qa: { state: 'needs_you', detail: { commit: COMMIT } },
      },
    });

    await page.goto(`/builder/${id}`);
    const main = page.getByRole('main');

    // The palette (D148): the Steps done are green on the rail — Plan, Resolve and CI —, and the ticket
    // open is the sidebar's active entry, on pale green.
    const rail = main.getByRole('group', { name: 'The Steps of ACME-201' });
    const done = rail.locator('[data-state="done"]');
    await expect(done).toHaveCount(3);
    await expect(done.first()).toHaveCSS('background-color', await paintOf(page, 'success'));
    // Each Step's name is read whole under its segment — on two lines if it must —, never cut.
    const cut = await rail
      .getByRole('button')
      .locator('span:last-child')
      .evaluateAll((labels) =>
        labels.filter((label) => label.scrollWidth > label.clientWidth).map((l) => l.textContent),
      );
    expect(cut).toEqual([]);
    const entry = page
      .getByRole('navigation', { name: 'Builder tickets' })
      .getByRole('link', { name: /ACME-201/ });
    await expect(entry).toHaveAttribute('data-active', 'true');
    await expect(entry).toHaveCSS('background-color', await paintOf(page, 'selected'));

    // The stream shows the last Step a session worked on: its log, without the harness's own line,
    // a message by its first line.
    const stream = main.getByRole('list', { name: 'What Resolve did' });
    await expect(stream.getByRole('listitem')).toHaveText([
      /I read the export first\.$/,
      /Bash: npm test$/,
      /npm test: 1 failed$/,
      /Pushed the branch$/,
    ]);
    await expect(main.getByRole('link', { name: 'Open the session' })).toHaveAttribute(
      'href',
      inATenant(`/runs/${SESSION_ID}`),
    );

    // Beside it, the checks of its head commit, then the session of the Step chosen.
    const details = main.getByRole('complementary', { name: 'Details of ACME-201' });
    await expect(details.getByRole('listitem')).toHaveText([
      'CIDonea1b2c3d',
      'QANeeds youa1b2c3dQA done',
    ]);
    await details.getByRole('tab', { name: 'Run' }).click();
    await expect(details.getByText('Resolver 1')).toBeVisible();
    await expect(details.getByText('Succeeded')).toBeVisible();
    await expect(details.getByText('$0.42')).toBeVisible();

    // What waits for the member, in the black card at the foot: QA done ends it.
    const ask = main.getByRole('region', { name: 'QA is waiting for you' });
    await expect(ask).toContainText('The build is green: test the change, then QA done.');
    await ask.getByRole('button', { name: 'QA done' }).click();

    await expect(page.getByText('QA of ACME-201 is done for this commit')).toBeVisible();
    await expect(ask).toBeHidden();
    await expect(
      main
        .getByRole('group', { name: 'The Steps of ACME-201' })
        .getByRole('button', { name: 'QA: Done' }),
    ).toBeVisible();

    // The session's own page shows the line the stream leaves out: the dispatch's first, with what
    // the session was for.
    await details.getByRole('link', { name: 'Open the session' }).click();
    await expect(page.getByText(STARTING_LINE)).toBeVisible();
  });

  test('Given a ticket whose pull request waits on its reviewers, nothing asking the member, when they open it, then its foot offers Read the comments, which queues a session on it and is then offered no more', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const key = 'ACME-206';
    // The resolvers work on enabled projects only; its pull request open on the code host, so that a
    // tick of the pull request sync leaves the ticket as it is.
    await new StackApi(page).write('PATCH', `/projects/${project.id}`, { enabled: true });
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 206,
      title: 'Round the instalments',
      branch: `fix/${key}`,
      state: 'OPEN',
      createdOn: new Date().toISOString(),
      headCommit: 'f00d206',
    });
    await seedTicket({
      key,
      projectId: project.id,
      status: 'pr_open',
      branch: `fix/${key}`,
      pullRequestId: 206,
    });
    const id = await seedBuilderTicket({
      key,
      summary: 'Round the instalments of the summary',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: { plan: DONE, publish: SKIPPED, resolve: DONE, pull_request: IN_REVIEW },
    });

    await page.goto(`/builder/${id}`);
    const main = page.getByRole('main');
    await expect(main.getByRole('region', { name: /waiting for you|failed/ })).toHaveCount(0);
    await main.getByRole('button', { name: 'Read the comments' }).click();

    await expect(page.getByText(`A resolver session on ${key} is queued`)).toBeVisible();
    await expect(main.getByRole('button', { name: 'Read the comments' })).toHaveCount(0);

    // Its session waits for its member's Runner: its target — the project's rules, the ticket it
    // follows up, its worktrees, its prompt — was built (D193). Disabled, its project's rule is why.
    // Its project's Tickets, which its target asks first: linked for this test alone, the project
    // being the file's.
    const api = new StackApi(page);
    await api.ticketsOnJira(project.id, 'ACME');
    // Undone however the test ends: the project is the file's, and the stack's database every spec's —
    // left linked, its Tickets would read the ACME tickets other specs filter.
    try {
      const sessionId = (await queuedFollowUpOf(key)) ?? '';
      await page.goto(`/runs/${sessionId}`);
      await expect(sessionWaitOf(page, RUNNER_WAIT)).toBeVisible({ timeout: DISPATCH_PASS_MS });

      // On the ticket's page its resolve Step says so until the session starts (D219): queued, with
      // the session's reason, and the ticket waits on others; its key links to it on its tracker, now
      // that its project's Tickets are linked (D102).
      await page.goto(`/builder/${id}`);
      const rail = main.getByRole('group', { name: `The Steps of ${key}` });
      await expect(
        rail.getByRole('button', {
          name: new RegExp(`^Resolve: Queued — .*(${RUNNER_WAIT.source})`),
        }),
      ).toBeVisible();
      await expect(
        page
          .getByRole('navigation', { name: 'Builder tickets' })
          .getByRole('heading', { name: /^Waiting on others/ }),
      ).toBeVisible();
      await expect(main.getByRole('link', { name: key, exact: true })).toHaveAttribute(
        'href',
        new RegExp(`/browse/${key}$`),
      );
      await page.goto(`/runs/${sessionId}`);
      await api.write('PATCH', `/projects/${project.id}`, { enabled: false });
      await expect(sessionWaitOf(page, disabledProjectWaitOf(project.name))).toBeVisible({
        timeout: DISPATCH_PASS_MS,
      });
      await api.write('POST', `/runs/${sessionId}/cancel`, {});
    } finally {
      await api.write('PATCH', `/projects/${project.id}`, {
        enabled: true,
        connectors: { tickets: null },
      });
    }
  });

  test('Given a ticket of the member a resolver works on, when they open its menu, then Reassign… opens the dialog of its plan, focus back on the menu once dismissed; and Cancel the ticket… asks first, then takes it out of the Builder, released: Start Workflow offers it again', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const api = new StackApi(page);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    // The fake Jira's ticket, so that Start Workflow can list it once it is out of the Builder: its
    // project's Tickets on the fake Jira, with the credential that reads them.
    await api.connectJira();
    await api.ticketsOnJira(project.id, 'ACME', 'team-acme');
    // Undone however the test ends, as above; and the Builder ticket taken out, so that builder.spec
    // starts the key again.
    try {
      const plan = await api.create<PlanRow>('/plans', {
        title: 'Round the VAT per line',
        projectIds: [project.id],
        brief: 'Round the VAT of each line, not of the invoice.',
      });
      await api.write('POST', `/runs/${plan.activeRun?.id}/cancel`, {});
      const id = await seedBuilderTicket({
        key: CANCELLED_KEY,
        summary: 'Round the VAT per line, not per invoice',
        projectId: project.id,
        status: 'active',
        planId: plan.id,
        steps: { plan: DONE, publish: SKIPPED, resolve: RUNNING },
      });

      await page.goto(`/builder/${id}`);
      const menu = page.getByRole('button', { name: `More actions on ${CANCELLED_KEY}` });

      await menu.click();
      await page.getByRole('menuitem', { name: 'Reassign…' }).click();
      const reassign = page.getByRole('dialog', { name: 'Reassign the plan' });
      await expect(reassign).toContainText('Round the VAT per line');
      await reassign.getByRole('button', { name: 'Cancel' }).click();
      await expect(menu).toBeFocused();

      await menu.click();
      await page.getByRole('menuitem', { name: 'Cancel the ticket…' }).click();
      const confirm = page.getByRole('alertdialog', { name: `Cancel ${CANCELLED_KEY}?` });
      await expect(confirm).toContainText('Its sessions stop, its plan is deleted');
      await confirm.getByRole('button', { name: 'Cancel ticket' }).click();

      await expect(page.getByText(`${CANCELLED_KEY} was cancelled`)).toBeVisible();
      await expect(page).not.toHaveURL(new RegExp(`/builder/${id}$`));
      await expect(
        page
          .getByRole('navigation', { name: 'Builder tickets' })
          .getByRole('link', { name: new RegExp(CANCELLED_KEY) }),
      ).toHaveCount(0);

      // Released: only a new start from the Builder claims it again, and Start Workflow offers it.
      await page.goto(START_WORKFLOW);
      await startRowOf(page, CANCELLED_KEY).click();
      await expect(
        startDetailOf(page).getByRole('button', { name: 'Start Workflow' }),
      ).toBeEnabled();
    } finally {
      await removeBuilderTicket(CANCELLED_KEY);
      await api.write('PATCH', `/projects/${project.id}`, {
        enabled: true,
        connectors: { tickets: null },
      });
    }
  });

  test('Given a ticket whose resolver stopped on a question and whose pull request was merged meanwhile, when the member cancels it, then the merge is read first: the cancel is refused saying so, the ticket is Done in the Builder, and its question no longer waits on Work', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const actionId = await seedStoppedSession({
      projectId: project.id,
      ticketKey: 'ACME-203',
      tried: 'Read the refunds; the ticket does not say which currency.',
      questions: [
        {
          question: 'Which currency for the refunds?',
          recommendation: "The invoice's",
          why: 'The refund mirrors the invoice',
          options: ["The account's"],
        },
      ],
    });
    const id = await seedBuilderTicket({
      key: 'ACME-203',
      summary: 'Refund in the currency of the invoice',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: { plan: DONE, publish: SKIPPED, resolve: { state: 'needs_you', detail: {} } },
    });
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 203,
      title: 'Refund in the currency of the invoice',
      branch: 'feat/ACME-203',
      state: 'MERGED',
      createdOn: new Date().toISOString(),
      headCommit: 'ccc0203',
    });

    await page.goto(`/builder/${id}`);
    await page.getByRole('button', { name: 'More actions on ACME-203' }).click();
    await page.getByRole('menuitem', { name: 'Cancel the ticket…' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Cancel ACME-203?' });
    await confirm.getByRole('button', { name: 'Cancel ticket' }).click();

    await expect(
      page.getByText(/ACME-203 is merged: a Builder ticket is cancelled only until/),
    ).toBeVisible();

    // Merged, never cancelled: among the done ones of the Builder, its question gone from Work.
    await page.goto('/builder');
    const list = page.getByRole('navigation', { name: 'Builder tickets' });
    await list.getByRole('button', { name: 'Show: Active' }).click();
    await page.getByRole('menuitemradio', { name: /Done/ }).click();
    await expect(list.getByRole('link', { name: /ACME-203/ })).toContainText('ACME-203 · Done');
    await page.goto(WORK);
    const needsYou = page.getByRole('region', { name: 'Needs you' });
    await expect(needsYou).toBeVisible();
    await expect(needsYou.locator(`a[href$="${actionId}"]`)).toHaveCount(0);
  });

  test('Given four tickets waiting on others and a merged one, when the member reads the Builder’s list, then the group shows three and how many more, which opens them; and Done in its menu lists the merged one, in the URL', async ({
    page,
  }) => {
    const project = await projectOf(page);
    for (const key of ['ACME-211', 'ACME-212', 'ACME-213', 'ACME-214']) {
      await waitingTicket(project.id, key);
    }
    await seedBuilderTicket({
      key: 'ACME-215',
      summary: 'Show the merchant on the refund',
      projectId: project.id,
      status: 'done',
      planId: null,
      steps: {
        plan: DONE,
        publish: SKIPPED,
        resolve: DONE,
        pull_request: DONE,
        ci: DONE,
        qa: DONE,
        merge: DONE,
      },
    });

    await page.goto('/builder');
    await page.waitForURL(TICKET_PAGE);
    const list = page.getByRole('navigation', { name: 'Builder tickets' });
    await expect(list.getByRole('heading', { name: /^Waiting on others/ })).toBeVisible();
    await expect(list.getByRole('link', { name: /Waiting ticket/ })).toHaveCount(3);
    await list.getByRole('button', { name: /^\d+ more$/ }).click();
    await expect(list.getByRole('link', { name: /Waiting ticket/ })).toHaveCount(4);

    await list.getByRole('button', { name: 'Show: Active' }).click();
    await page.getByRole('menuitemradio', { name: /Done/ }).click();
    await expect(page).toHaveURL(/\?status=done$/);
    await expect(list.getByRole('heading', { name: /^Done/ })).toBeVisible();
    await expect(list.getByRole('link', { name: /ACME-215/ })).toContainText('ACME-215 · Done');
  });

  test('Given a ticket’s page, when the member widens its detail pane and reloads, then the pane keeps its width (D143); and on a narrower window the detail is a sheet that Details opens', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const id = await waitingTicket(project.id, 'ACME-221');

    await page.goto(`/builder/${id}`);
    const details = page.getByRole('complementary', { name: 'Details of ACME-221' });
    const before = (await details.boundingBox())?.width ?? 0;
    await page.locator('[data-slot="resizable-handle"]').focus();
    for (let step = 0; step < 3; step += 1) {
      await page.keyboard.press('ArrowLeft');
    }
    await expect
      .poll(async () => (await details.boundingBox())?.width ?? 0)
      .toBeGreaterThan(before);
    const widened = (await details.boundingBox())?.width ?? 0;

    await page.reload();
    await expect
      .poll(async () => Math.round((await details.boundingBox())?.width ?? 0))
      .toBe(Math.round(widened));

    await page.setViewportSize({ width: 1000, height: 800 });
    await expect(details).toBeHidden();
    await page.getByRole('button', { name: 'Details' }).click();
    const sheet = page.getByRole('dialog', { name: 'Details of ACME-221' });
    await expect(sheet.getByRole('tab', { name: 'Checks' })).toBeVisible();
    await expect(sheet.getByRole('listitem')).toHaveCount(2);
  });
});

// A repository no other spec imports, whose tracker project LEFT holds the fake's LEFT-3.
const LEFT_REPOSITORY = 'acme/service-45';
const LEFT_KEY = 'LEFT-3';

test.describe('Builder: a key whose Builder plan a failed cancel left starts again', () => {
  test('Given the member’s Builder plan of a key no Builder ticket holds, when they start the key, then that plan is discarded and the ticket enters the Builder', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectJira();
    const [project] = await api.importRepositories([LEFT_REPOSITORY]);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await api.ticketsOnJira(project.id, 'LEFT', 'team-left');
    const left = await seedLeftBuilderPlan(LEFT_KEY, project.id);

    // Started as the dashboard starts it, through the API: Start Workflow's list offers no key a plan
    // holds, the one left by the failed cancel included.
    const started = await api.create<BuilderTicketRow>('/builder-tickets', {
      key: LEFT_KEY,
      projectId: project.id,
    });

    // Not refused as a plan's ticket: the plan left is gone (discardLeftPlans), and the key is in the
    // Builder again.
    expect(started.key).toBe(LEFT_KEY);
    expect(await planExists(left)).toBe(false);
    await page.goto(`/builder/${started.id}`);
    await expect(
      page.getByRole('main').getByRole('group', { name: `The Steps of ${LEFT_KEY}` }),
    ).toBeVisible();
  });
});
