import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { expect, test } from './support/answers';
import { onE2eDatabase } from '../stack/database';
import { START_WORKFLOW, startDetailOf, startRowOf, TICKET_PAGE } from './support/builder';
import { fakeVendors, signIn, StackApi } from './support/stack-api';

// Start Workflow on the fake Jira (D132, D136): a ticket filtered by repository and started in any
// project of its tracker project, a filter that reads nothing named, and the ticket's page with its
// key linked to its tracker, its rail — the plan Step queued while its planner's session waits
// (D219) —, its checks and its row in the sidebar; a ticket started without a plan on an existing
// branch, its open pull request then the ticket's, a branch another pull request goes to refused, its
// plan holding it only — no brief, no planner, a message refused (D228) — and its resolver session
// started by the member.

// Two projects of the tracker project ACME on the fake Jira: service-41's filter carries the team's
// label, team-acme, which the fake's ACME-101 has; service-42's carries it mistyped, tam-acme, so
// that its filter reads nothing.
const READING = 'acme/service-41';
const MISTYPED = 'acme/service-42';
const KEY = 'ACME-101';

// The repository rule split in two (D132): a project's label decides which tickets the Builder lists
// through it, not where a ticket can start.
test.describe('Builder: Start in any project of the ticket’s tracker project, and a filter that reads nothing named (D132)', () => {
  test('Given two enabled projects of the ticket’s tracker project, one with its label mistyped, when the member filters by repository, chooses the ticket and starts it in that one, then it is offered after the one that reads it, the ticket leaves Start Workflow while the page stays on it, and the mistyped filter is named; its page then shows its rail, its checks and its row in the sidebar', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectJira();
    const [reading, mistyped] = await api.importRepositories([READING, MISTYPED]);
    for (const [project, label] of [
      [reading, 'team-acme'],
      [mistyped, 'tam-acme'],
    ] as const) {
      await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
      await api.ticketsOnJira(project.id, 'ACME', label);
    }

    await page.goto(START_WORKFLOW);

    const unread = page.getByText(new RegExp(`No ticket read for .*${mistyped.name}.*Check`));
    await expect(unread).toBeVisible();
    // Its words end before its action begins: the button never covers them.
    const notice = page.getByRole('alert').filter({ has: unread });
    const words = await unread.boundingBox();
    const action = await notice.getByRole('link').boundingBox();
    expect((words?.x ?? 0) + (words?.width ?? 0)).toBeLessThanOrEqual(action?.x ?? 0);

    // The filters, in the sidebar: a checkbox per repository that reads a ticket, with how
    // many; unchecked, its tickets leave the list, and the URL keeps it.
    const filters = page.getByRole('navigation', { name: 'Filters' });
    const readingBox = filters.getByRole('checkbox', {
      name: new RegExp(`^${reading.name}, \\d+ tickets?$`),
    });
    await readingBox.click();
    await expect(page).toHaveURL(new RegExp(`hide=${reading.id}`));
    // Each filter's section closes on its name, saying what it holds back, and opens again.
    const repositories = filters.getByRole('button', { name: /^Repository/ });
    await repositories.click();
    await expect(repositories).toHaveAttribute('aria-expanded', 'false');
    await expect(repositories).toContainText('1 hidden');
    await expect(readingBox).toBeHidden();
    await repositories.click();
    await expect(readingBox).toBeVisible();
    await expect(startRowOf(page, KEY)).toHaveCount(0);
    await readingBox.click();
    await expect(page).toHaveURL(new RegExp(`${START_WORKFLOW}$`));

    // Chosen, the ticket is in the URL and its Start beside the list: the project that reads it
    // first, the other offered after it.
    await startRowOf(page, KEY).click();
    await expect(page).toHaveURL(new RegExp(`${START_WORKFLOW}/${KEY}$`));
    const detail = startDetailOf(page);
    await expect(detail.getByRole('heading', { level: 2 })).toBeVisible();
    const startIn = detail.getByRole('combobox', { name: 'Starts in' });
    await expect(startIn.getByRole('option')).toHaveText([reading.name, mistyped.name]);
    await expect(startIn).toHaveValue(reading.id);
    await expect(detail.getByText('A plan is created with this ticket as T1.')).toBeVisible();
    // Beside the slots free, who never chose their number has the limit's (D58).
    await expect(
      detail.getByText(
        /Now: \d+ of \d+ free\. Until you choose your number on Settings › Harness, you have as many as the limit allows\.$/,
      ),
    ).toBeVisible();

    await startIn.selectOption(mistyped.id);
    await detail.getByRole('button', { name: 'Start Workflow' }).click();

    // Started, the page stays on the list, nothing chosen: the ticket leaves it, and the toast
    // says it is in the Builder and opens it.
    await expect(
      page.getByText(`${KEY} is in the Builder: the planner reads it next`),
    ).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${START_WORKFLOW}$`));
    await expect(startRowOf(page, KEY)).toHaveCount(0);
    await expect(detail.getByText('Choose a ticket to start it.')).toBeVisible();
    await page.getByRole('button', { name: 'Open', exact: true }).click();

    // Its page: its summary, its key — a link to it on its tracker (D102) — in the project chosen,
    // the rail of its seven Steps at the plan, queued while its planner's session waits to start —
    // no Runner runs it here, so no session holds the Step yet and the stream shows its facts
    // (D219) —, its checks beside it, and the ticket in the sidebar, under Waiting on others.
    await page.waitForURL(TICKET_PAGE);
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: KEY, exact: true })).toHaveAttribute(
      'href',
      new RegExp(`/browse/${KEY}$`),
    );
    await expect(main.getByText(` · ${mistyped.name}`)).toBeVisible();
    const rail = main.getByRole('group', { name: `The Steps of ${KEY}` });
    await expect(rail.getByRole('button')).toHaveCount(7);
    await expect(
      rail.getByRole('button', { name: /^Plan & revision: Queued( — .+)?$/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByText(/^Queued( — .+)?$/)).toBeVisible();
    await expect(main.getByText('What happened')).toBeVisible();
    const details = main.getByRole('complementary', { name: `Details of ${KEY}` });
    await expect(details.getByRole('listitem')).toHaveText([
      'CINot reachedNo commit yet',
      'QANot reachedNo commit yet',
    ]);
    const builderTickets = page.getByRole('navigation', { name: 'Builder tickets' });
    await expect(builderTickets.getByRole('heading', { name: /^Waiting on others/ })).toBeVisible();
    await expect(builderTickets.getByRole('heading', { name: /^Working/ })).toHaveCount(0);
    const row = builderTickets.getByRole('link', { name: new RegExp(KEY) });
    await expect(row).toHaveAttribute('aria-current', 'page');

    // A Step chosen on the rail is in the URL; the flow opens on demand, and a box of it is a Step.
    await rail.getByRole('button', { name: 'CI: Not reached' }).click();
    await expect(page).toHaveURL(/\?step=ci$/);
    await expect(rail.getByRole('button', { name: 'CI: Not reached' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await main.getByRole('button', { name: 'Show the flow' }).click();
    const flow = page.getByRole('dialog', { name: `The flow of ${KEY}` });
    await expect(flow).toBeVisible();
    await flow.getByTestId('rf__node-plan').click();
    await expect(flow).toBeHidden();
    await expect(page).toHaveURL(/\?step=plan$/);

    // /builder opens on a ticket, in place of its URL.
    await page.goto('/builder');
    await page.waitForURL(TICKET_PAGE);
  });
});

// A repository no other spec imports, whose tracker project BRCH holds the fake's BRCH-7 (D136): its
// branches are the fake's, main and release/01 to release/59.
const ON_A_BRANCH = 'acme/service-43';
const BRANCH_KEY = 'BRCH-7';

// The resolver session a Start without a plan queued on T1 of the ticket's plan, and that plan.
const startedOf = (key: string): Promise<{ runId: string; planId: string } | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ runId: string; planId: string }>(
      `SELECT r.id AS "runId", pt.plan_id AS "planId" FROM runs r
       JOIN plan_tickets pt ON pt.id = r.plan_ticket_id
       WHERE pt.ticket_key = $1 ORDER BY r.queued_at DESC LIMIT 1`,
      [key],
    );
    return rows[0] ?? null;
  });

// The branch T1 of the ticket's plan keeps until its resolver's claim writes it on the ticket.
const chosenBranchOf = (key: string): Promise<string | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ branch: string | null }>(
      'SELECT branch FROM plan_tickets WHERE ticket_key = $1 ORDER BY created_at DESC LIMIT 1',
      [key],
    );
    return rows[0]?.branch ?? null;
  });

test.describe('Builder: Start on an existing branch, its open pull request then the ticket’s (D136)', () => {
  test('Given a repository with a branch whose pull request is open and a branch another pull request goes to, on a narrow window, when the member starts a ticket, then its base branch is not offered; on the second it is refused under the button; on the first, named with its pull request in the list, then the ticket enters the Builder on it', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectJira();
    const [project] = await api.importRepositories([ON_A_BRANCH]);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await api.ticketsOnJira(project.id, 'BRCH', 'team-brch');
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60_000).toISOString();
    await fakeVendors.putPullRequest({
      repo: ON_A_BRANCH,
      id: 71,
      title: 'The refund work, open for review',
      branch: 'release/07',
      state: 'OPEN',
      createdOn: twoDaysAgo,
      headCommit: 'abc7071',
    });
    await fakeVendors.putPullRequest({
      repo: ON_A_BRANCH,
      id: 72,
      // A contributor's, from their fork: it is refused as any other (D212).
      title: 'Stacked on release/08',
      fork: 'stranger/on-a-branch',
      branch: 'release/09',
      state: 'OPEN',
      createdOn: twoDaysAgo,
      headCommit: 'abc7072',
      destination: 'release/08',
    });

    // A window under 1,100 px: the ticket chosen opens in a sheet.
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.goto(START_WORKFLOW);
    await startRowOf(page, BRANCH_KEY).click();
    const sheet = page.getByRole('dialog', { name: 'Ticket' });
    const branch = sheet.getByRole('combobox', { name: 'Branch', exact: true });
    await expect(branch).toHaveText(`New branch fix/${BRANCH_KEY}`);
    await sheet.getByRole('radio', { name: 'Without a plan' }).click();
    // Without a plan, Tillerly still opens one to hold the ticket: nothing in it waits for a review.
    await expect(
      sheet.getByText('Tillerly opens a plan to hold it, with nothing for you to review.'),
    ).toBeVisible();
    // The pull request is the member's to open: no resolver opens one.
    await expect(
      sheet.getByText(
        'A resolver works on it on its ticket branch, then asks you to open its pull request.',
      ),
    ).toBeVisible();

    // The repository's base branch is never offered: Start would refuse it (D136).
    await branch.click();
    const search = page.getByRole('combobox', { name: 'Search the branches by name' });
    await search.fill('main');
    await expect(page.getByText('No branch matches.')).toBeVisible();
    await expect(page.getByRole('option', { name: 'main', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // A branch an open pull request goes to: the API refuses it, in its words, under the button.
    await branch.click();
    await page.getByRole('combobox', { name: 'Search the branches by name' }).fill('release/08');
    await page.getByRole('option', { name: 'release/08' }).click();
    await sheet.getByRole('button', { name: 'Start Workflow' }).click();
    await expect(
      sheet.getByText('release/08 is the destination of the open pull request #72'),
    ).toBeVisible();

    // The branch whose pull request is open: the list names its pull request, and Start takes it.
    await branch.click();
    await page.getByRole('combobox', { name: 'Search the branches by name' }).fill('release/07');
    const withItsPullRequest = page.getByRole('option', { name: /release\/07/ });
    await expect(withItsPullRequest).toContainText('PR #71 open');
    await withItsPullRequest.click();
    await expect(branch).toHaveText('release/07');
    await sheet.getByRole('button', { name: 'Start Workflow' }).click();

    await expect(
      page.getByText(`${BRANCH_KEY} is in the Builder: a resolver starts on it next`),
    ).toBeVisible();
    expect(await chosenBranchOf(BRANCH_KEY)).toBe('release/07');

    // Its resolver session is the member's own Start, and the plan holding the ticket has no planner
    // (D228): no brief, no composer, nothing to start from it, and a message to it refused.
    const started = await startedOf(BRANCH_KEY);
    await page.goto(`/runs/${started?.runId ?? ''}`);
    await page.getByRole('button', { name: 'Details' }).click();
    const session = page.getByRole('dialog', { name: 'Session' });
    await expect(session.getByText('Trigger')).toBeVisible();
    await expect(session.getByText('Started by you')).toBeVisible();
    await page.goto(`/plans/${started?.planId ?? ''}`);
    const main = page.getByRole('main');
    await expect(
      main.getByText(
        'This plan only holds a ticket started without a plan: there is no planner to write to.',
      ),
    ).toBeVisible();
    await expect(main.getByText(/· brief/)).toHaveCount(0);
    // Its header names its repository alone: no planner reads it, nor costs anything.
    await expect(main.getByText('Its repository')).toBeVisible();
    await expect(main.getByText('The planner reads')).toHaveCount(0);
    await expect(main.getByRole('combobox', { name: 'Add repository' })).toHaveCount(0);
    await expect(main.getByRole('textbox', { name: 'Your message to the planner' })).toHaveCount(0);
    const openDetails = page.getByRole('button', { name: 'Details' });
    await expect(openDetails).toBeVisible();
    await openDetails.click();
    const details = page.getByRole('dialog', { name: 'Details' });
    await expect(details.getByText(BRANCH_KEY).first()).toBeVisible();
    await expect(
      details.getByRole('button', { name: /^(Start ready tickets|Implement|Publish)/ }),
    ).toHaveCount(0);
    await page.keyboard.press('Escape');
    const message = await new StackApi(page).attempt(
      'POST',
      `/plans/${started?.planId ?? ''}/messages`,
      { content: 'Grill me', answers: [] },
    );
    expect(message.status()).toBe(400);
    expect(errorAnswerSchema.parse(await message.json()).code).toBe('PLAN_WITHOUT_PLANNER');
  });
});
