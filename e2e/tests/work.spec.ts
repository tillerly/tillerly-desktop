import type { Locator, Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { seedBuilderTicket } from './support/builder';
import { signIn, StackApi } from './support/stack-api';
import type { PlanRow, ProjectRow, SeededStep } from './support/support.interface';
import { seedTicket } from './support/tickets';
import { seedHumanAction, WORK } from './support/work';
import { inATenant } from './support/tenant-pages';

// Work, the home: Needs you, the human action chosen in the detail with its one action, Mark as
// done and Undo; Your tickets, what needs the member first, a claimed one's status corrected and
// its tracking stopped; the Agents, each slot linked to its session; the detail as a sheet on a
// narrow window; and two bugs of two projects, each started in its own.

// A repository no other spec imports: the human actions and the tickets of these tests are on its
// project. The database is the suite's, so the lists hold other specs' too: each test reads its own.
const REPOSITORY = 'acme/service-47';
// The second repository of the bugs of two projects.
const OTHER_REPOSITORY = 'acme/service-48';

const DONE: SeededStep = { state: 'done', detail: {} };
const SKIPPED: SeededStep = { state: 'skipped', detail: {} };

const projectOf = async (page: Page): Promise<ProjectRow> => {
  await signIn(page);
  const api = new StackApi(page);
  await api.connectBitbucket();
  const [project] = await api.importRepositories([REPOSITORY]);
  return project;
};

// Where a row of Your tickets lays its cells out — its key, its summary, where it is in its flow —,
// measured in the browser: jsdom has no layout.
const cellsOf = (row: Locator) =>
  row.locator(':scope > span').evaluateAll((cells) =>
    cells.map((cell) => {
      const box = cell.getBoundingClientRect();
      return { left: box.left, right: box.right, height: box.height };
    }),
  );

// Work, the home: what waits for the member, the one chosen beside it, their tickets, and
// what their agents do.
test.describe('Work: Needs you, the human action chosen, Your tickets and the Agents', () => {
  test('Given a resolver’s question on a pull request and a reply to paste, when the member opens Work, then each is a row, the one chosen is in the detail with its one action, and Mark as done closes it until Undo', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const question = await seedHumanAction({
      projectId: project.id,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'ACME-301',
      pullRequestId: 12,
      message: 'Open the pull request of ACME-301\nI pushed fix/ACME-301 and its tests pass.',
      done: false,
    });
    const reply = await seedHumanAction({
      projectId: project.id,
      actorType: 'resolver',
      slot: 2,
      ticketKey: 'ACME-302',
      pullRequestId: null,
      message: 'Paste the reply on ACME-302\nRounded per line, as the reviewer asked.',
      done: false,
    });

    await page.goto(`${WORK}/${question}`);
    const needsYou = page.getByRole('region', { name: 'Needs you' });
    const questionRow = needsYou.getByRole('link', { name: /^Open the pull request of ACME-301/ });
    await expect(questionRow).toContainText('ACME-301 · Resolver 1');
    await expect(questionRow).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('main').getByText(/^\d+ needs? you$/)).toBeVisible();

    // Beside it, its detail: the card of who asks, Open PR first, its facts.
    const detail = page.getByRole('complementary', { name: 'Details' });
    await expect(
      detail.getByRole('heading', { name: 'Open the pull request of ACME-301' }),
    ).toBeVisible();
    const ask = detail.getByRole('region', { name: 'Resolver 1 asks' });
    await expect(ask).toContainText('I pushed fix/ACME-301 and its tests pass.');
    await expect(ask.getByRole('link', { name: 'Open PR' })).toHaveAttribute(
      'href',
      /pull-requests\/12$/,
    );
    await expect(detail.getByText('PR #12')).toBeVisible();

    // Another chosen: in the URL, its own action — the message, to paste.
    await needsYou.getByRole('link', { name: /^Paste the reply on ACME-302/ }).click();
    await expect(page).toHaveURL(new RegExp(`${WORK}/${reply}$`));
    await expect(
      detail
        .getByRole('region', { name: 'Resolver 2 asks' })
        .getByRole('button', { name: 'Copy the message' }),
    ).toBeVisible();

    // Done: it leaves the list, and Undo brings it back.
    await detail.getByRole('checkbox', { name: 'Mark as done' }).click();
    await expect(page.getByText('Done: Paste the reply on ACME-302')).toBeVisible();
    await expect(needsYou.getByRole('link', { name: /^Paste the reply on ACME-302/ })).toHaveCount(
      0,
    );
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(
      needsYou.getByRole('link', { name: /^Paste the reply on ACME-302/ }),
    ).toBeVisible();

    // Done again, it is listed with the done ones once they are shown.
    await needsYou.getByRole('link', { name: /^Paste the reply on ACME-302/ }).click();
    await detail.getByRole('checkbox', { name: 'Mark as done' }).click();
    await expect(needsYou.getByRole('link', { name: /^Paste the reply on ACME-302/ })).toHaveCount(
      0,
    );
    await page.getByRole('switch', { name: 'Show done' }).click();
    await expect(
      page
        .getByRole('region', { name: 'Done' })
        .getByRole('link', { name: /^Paste the reply on ACME-302/ }),
    ).toBeVisible();
  });

  test('Given two tickets of the member in the Builder, one claimed by a resolver, when they open Work, then Your tickets lists what needs them first with where each is; the claimed one’s menu corrects its status and stops tracking it', async ({
    page,
  }) => {
    const project = await projectOf(page);
    await seedBuilderTicket({
      key: 'ACME-311',
      summary: 'Stream the export for large accounts',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: { plan: DONE, publish: SKIPPED, resolve: { state: 'running', detail: {} } },
    });
    // A key as long as an issue of GitHub's: it never runs into its summary, nor onto two lines.
    await seedBuilderTicket({
      key: 'acme/service-47#313',
      summary: 'Round the instalments of the summary',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: { plan: DONE, publish: SKIPPED, resolve: { state: 'running', detail: {} } },
    });
    const atReview = await seedBuilderTicket({
      key: 'ACME-312',
      summary: 'Add the CSV export to the invoices list',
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
      key: 'ACME-312',
      projectId: project.id,
      status: 'pushed',
      branch: 'fix/ACME-312',
      pullRequestId: null,
    });

    await page.goto(WORK);
    const yourTickets = page.getByRole('region', { name: 'Your tickets' });
    const rows = yourTickets
      .getByRole('listitem')
      .filter({ hasText: /ACME-31[12]/ })
      .getByRole('link');
    await expect(rows).toHaveText([
      /^ACME-312Add the CSV export to the invoices listPull request · Needs you$/,
      /^ACME-311Stream the export for large accountsResolve · In progress$/,
    ]);
    await expect(rows.first()).toHaveAttribute('href', inATenant(`/builder/${atReview}`));
    await expect(
      yourTickets.getByRole('link', { name: /^All \d+ in the Builder$/ }),
    ).toHaveAttribute('href', inATenant('/builder'));

    // The rows share their columns: each key ends before its summary, on one line, and where each
    // is in its flow starts at the same place, whether its row has a menu (ACME-312) or not.
    const long = yourTickets
      .getByRole('listitem')
      .filter({ hasText: 'acme/service-47#313' })
      .getByRole('link');
    const laidOut = [await cellsOf(rows.first()), await cellsOf(rows.last()), await cellsOf(long)];
    for (const [key, summary] of laidOut) {
      expect(key.right).toBeLessThanOrEqual(summary.left);
    }
    expect(laidOut[2][0].height).toBe(laidOut[1][0].height);
    expect(new Set(laidOut.map((cells) => cells[2].left)).size).toBe(1);

    // Only the claimed one has the resolvers' ticket to correct: its status, read as the menu opens.
    await expect(
      yourTickets.getByRole('button', { name: 'More actions for ACME-311' }),
    ).toHaveCount(0);
    const menu = yourTickets.getByRole('button', { name: 'More actions for ACME-312' });
    await menu.click();
    await expect(page.getByRole('menuitemradio', { name: 'Pushed · open the PR' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('menuitemradio', { name: 'PR open' }).click();
    await menu.click();
    await expect(page.getByRole('menuitemradio', { name: 'PR open' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    // Stop tracking asks first; then the resolvers' ticket is gone, and the menu with it.
    await page.getByRole('menuitem', { name: 'Stop tracking…' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Stop tracking ACME-312?' });
    await expect(confirm).toContainText('Nothing changes on its tracker.');
    await confirm.getByRole('button', { name: 'Stop tracking' }).click();
    await expect(menu).toHaveCount(0);
  });

  test('Given a plan whose planner is queued, when the member opens Work, then the Agents list each slot, the planner with its plan, linked to its session', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const api = new StackApi(page);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    const plan = await api.create<PlanRow>('/plans', {
      title: 'Refunds in the ledger',
      projectIds: [project.id],
      brief: 'Write each refund in the ledger, with its fee.',
    });

    await page.goto(WORK);
    const agents = page.getByRole('navigation', { name: 'Agents' });
    await expect(agents.getByText('Resolver 1')).toBeVisible();
    await expect(agents.getByText('Triage', { exact: true })).toBeVisible();
    // No Runner: the planner's session waits, the newest of the plans, ours.
    const planner = agents.getByRole('link', { name: /^Planner/ });
    await expect(planner).toContainText('Refunds in the ledger · queued');
    await expect(planner).toHaveAttribute('href', inATenant(`/runs/${plan.activeRun?.id ?? ''}`));

    // Elsewhere, the sidebar holds that page's list instead.
    await page.goto('/builder/start');
    await expect(agents).toHaveCount(0);
  });

  test('Given two bugs the triage filed on two projects, when the member looks at the first, then chooses the second and starts it, then what is started is the second, in its own project', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const [other] = await new StackApi(page).importRepositories([OTHER_REPOSITORY]);
    const bugOf = (projectId: string, ticketKey: string) =>
      seedHumanAction({
        projectId,
        actorType: 'triage',
        slot: 1,
        ticketKey,
        pullRequestId: null,
        message: `Groom and start ${ticketKey}\nFrom the logs.`,
        done: false,
      });
    const first = await bugOf(project.id, 'ACME-331');
    await bugOf(other.id, 'ACME-332');

    await page.goto(`${WORK}/${first}`);
    const detail = page.getByRole('complementary', { name: 'Details' });
    await expect(detail.getByRole('button', { name: 'Start ACME-331' })).toBeVisible();
    await page
      .getByRole('region', { name: 'Needs you' })
      .getByRole('link', { name: /^Groom and start ACME-332/ })
      .click();
    const start = detail.getByRole('button', { name: 'Start ACME-332' });
    await expect(start).toBeVisible();
    await start.click();

    const asked = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/builder-tickets'),
    );
    await page.getByRole('button', { name: 'Start Workflow' }).click();
    expect((await asked).postDataJSON()).toMatchObject({ key: 'ACME-332', projectId: other.id });
  });

  test('Given a window narrower than 1,100 px, when the member chooses an item, then its detail opens as a sheet', async ({
    page,
  }) => {
    const project = await projectOf(page);
    await seedHumanAction({
      projectId: project.id,
      actorType: 'triage',
      slot: 1,
      ticketKey: 'ACME-321',
      pullRequestId: null,
      message: 'Groom and start ACME-321\nFee missing on the summary, from the logs.',
      done: false,
    });
    await page.setViewportSize({ width: 1000, height: 800 });

    await page.goto(WORK);
    await expect(page.getByRole('complementary', { name: 'Details' })).toHaveCount(0);
    await page
      .getByRole('region', { name: 'Needs you' })
      .getByRole('link', { name: /^Groom and start ACME-321/ })
      .click();

    const sheet = page.getByRole('dialog', { name: 'Details' });
    await expect(sheet.getByRole('heading', { name: 'Groom and start ACME-321' })).toBeVisible();
    await expect(
      sheet
        .getByRole('region', { name: 'Triage asks' })
        .getByRole('button', { name: 'Start ACME-321' }),
    ).toBeVisible();
  });
});
