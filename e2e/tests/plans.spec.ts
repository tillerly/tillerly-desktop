import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { conversationPromptOf, seedPlanQuestion, seedPublished, PLANS } from './support/plans';
import { signIn, StackApi } from './support/stack-api';
import type { PlanRow, ProjectRow } from './support/support.interface';
import { inATenantUrl } from './support/tenant-pages';
import { seedTicket } from './support/tickets';

// Plans: a planner's questions with their recommendations preselected, answered and closed, its
// drafts beside it and Publish naming what it writes; a plan started from /plans/new and deleted
// from its menu, asked first; a message typed in one plan and never in the next; a published ticket a resolver took meanwhile, its start refused; and its
// drafts in a sheet on a narrow window.

// A repository no other spec imports: the plans of these tests are on its project. The database is
// the suite's, so the sidebar holds other specs' plans too: each test reads its own.
const REPOSITORY = 'acme/service-52';

const projectOf = async (page: Page): Promise<ProjectRow> => {
  await signIn(page);
  const api = new StackApi(page);
  await api.connectBitbucket();
  const [project] = await api.importRepositories([REPOSITORY]);
  await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
  return project;
};

// A plan with a ticket drafted, its planner's turn cancelled: the stack runs no Runner.
const planOf = async (page: Page, project: ProjectRow, title: string): Promise<PlanRow> => {
  const api = new StackApi(page);
  const plan = await api.create<PlanRow>('/plans', {
    title,
    projectIds: [project.id],
    brief: 'When an invoice is refunded, write the refund in the ledger.',
  });
  await api.write('POST', `/runs/${plan.activeRun?.id}/cancel`, {});
  await api.write('POST', `/plans/${plan.id}/tickets`, {
    projectId: project.id,
    type: 'story',
    title: 'Write refunds as ledger lines',
    impactedService: 'billing',
    storyPoints: 3,
    description: 'A refund writes a reversing pair of lines.',
  });
  return plan;
};

// Plans · plan: what the planner asks, its drafts beside it, and Publish.
test.describe('Plans: the conversation, the questions, the drafts and Publish', () => {
  test('Given a plan whose planner asks two questions, when the member opens it, then the recommendations are preselected and Publish waits; sent, the answers close them and Publish names what it writes', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const plan = await planOf(page, project, 'Refunds in the ledger');
    await seedPlanQuestion({
      planId: plan.id,
      question: 'Which refunds go in the ledger?',
      recommendation: 'Full and partial refunds',
      why: 'The ledger already records partial payments as lines.',
      options: ['Full refunds only'],
    });
    await seedPlanQuestion({
      planId: plan.id,
      question: 'Where does the refund show?',
      recommendation: 'On the invoice page, under payments',
      why: 'Where customers already look for what they paid.',
      options: ['As a credit note PDF', 'Both'],
    });

    await page.goto(`${PLANS}/${plan.id}`);
    // In the sidebar, under Needs you, with what it waits for.
    const row = page
      .getByRole('navigation', { name: 'Plans' })
      .getByRole('region', { name: 'Needs you' })
      .getByRole('link', { name: /^Refunds in the ledger/ });
    await expect(row).toContainText('2 questions');
    await expect(row).toHaveAttribute('aria-current', 'page');

    // The reading column: the brief, then the questions, each on its recommendation.
    const main = page.getByRole('main');
    await expect(main.getByText('You · brief')).toBeVisible();
    const first = main.getByRole('radiogroup', { name: /Which refunds go in the ledger/ });
    await expect(first.getByRole('radio', { name: /Full and partial refunds/ })).toBeChecked();
    await expect(main.getByText('Recommended answers are preselected.')).toBeVisible();

    // Beside it, the ticket drafted; Publish waits for the answers.
    const detail = page.getByRole('complementary', { name: 'Details' });
    await expect(detail.getByText('Write refunds as ledger lines')).toBeVisible();
    await expect(detail.getByRole('button', { name: 'Publish 1 ticket' })).toBeDisabled();
    await expect(detail.getByText('Answer the planner’s questions to publish.')).toBeVisible();

    // One question at a time: another answer for the second, one step on, then both sent
    // with one message.
    const questions = main.getByRole('region', { name: 'Open questions (2)' });
    await expect(questions.getByText('Question 1 of 2')).toBeVisible();
    await questions.getByRole('button', { name: 'Next question' }).click();
    await expect(first).toHaveCount(0);
    await questions
      .getByRole('radiogroup', { name: /Where does the refund show/ })
      .getByRole('radio', { name: 'Both' })
      .click();
    await main.getByRole('button', { name: 'Send 2 answers' }).click();
    await expect(questions).toHaveCount(0);
    await expect(
      main.getByText('Full and partial refunds', { exact: false }).first(),
    ).toBeVisible();

    // The answers queue a planner turn, waiting for a machine the stack has none of: Publish says it
    // waits for it, never greyed out in silence (D232).
    await expect(detail.getByRole('button', { name: 'Publish 1 ticket' })).toBeDisabled();
    await expect(
      detail.getByText('A session of this plan is queued or running: Publish waits for it to end.'),
    ).toBeVisible();

    // The turn the message queued cancelled, Publish names what it writes, and asks first.
    const api = new StackApi(page);
    const sent = await api.get<PlanRow>(`/plans/${plan.id}`);
    await api.write('POST', `/runs/${sent.activeRun?.id}/cancel`, {});
    await expect(row).toContainText('Ready to publish · 1 ticket');
    await expect(
      detail.getByText('Nothing reaches your tracker or your docs before you publish.'),
    ).toBeVisible();
    await detail.getByRole('button', { name: 'Publish 1 ticket' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Publish 1 draft?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    // The tabs: Docs and Details, the one open in the URL.
    await detail.getByRole('tab', { name: /^Details/ }).click();
    await expect(page).toHaveURL(/\?tab=details$/);
    await expect(detail.getByText('Planner turns')).toBeVisible();
    // One primary action in the pane (design/dashboard/01-PRINCIPLES.md §4): Publish is black, the
    // settings' Save the outline second choice.
    const publish = await detail
      .getByRole('button', { name: 'Publish 1 ticket' })
      .evaluate((button) => getComputedStyle(button).backgroundColor);
    await expect(detail.getByRole('button', { name: 'Save', exact: true })).not.toHaveCSS(
      'background-color',
      publish,
    );

    // The repositories the planner reads, under the title: another added at once, and the
    // conversation says the member did.
    const [other] = await api.importRepositories(['acme/service-56']);
    await api.write('PATCH', `/projects/${other.id}`, { enabled: true });
    const chips = main.getByRole('list', { name: 'The planner reads' });
    await expect(chips.getByText('service-52')).toBeVisible();
    await expect(
      chips.getByRole('button', { name: 'Take service-52 out of the plan' }),
    ).toHaveCount(0);
    await main.getByRole('combobox', { name: 'Add repository' }).click();
    await page.getByRole('option', { name: 'service-56' }).click();
    await expect(page.getByText('Added service-56 to the plan', { exact: true })).toBeVisible();
    await expect(
      main.getByText('You added service-56 to the plan. The planner reads it from its next turn.'),
    ).toBeVisible();
    await expect(
      chips.getByRole('button', { name: 'Take service-56 out of the plan' }),
    ).toBeVisible();

    await detail.getByRole('tab', { name: /^Docs/ }).click();
    await expect(detail.getByRole('region', { name: 'Domain terms' })).toBeVisible();
  });

  test('Given the member starting a plan, when they fill its form at /plans/new, would leave it — asked first, they stay — and double-click Start planning, then one plan is made, its owner named and reassignable, and its page opens on the brief; its menu offers Reassign, and deletes it asked first', async ({
    page,
  }) => {
    await projectOf(page);
    await page.goto(PLANS);
    await page.getByRole('link', { name: 'New plan' }).click();
    await expect(page).toHaveURL(inATenantUrl(`${PLANS}/new`));
    await expect(page.getByRole('heading', { name: 'New plan', level: 1 })).toBeVisible();

    await page.getByLabel('Title').fill('Dunning emails');
    await page.getByRole('checkbox', { name: REPOSITORY.split('/')[1] }).check();
    await page
      .getByLabel('What do you want to build?')
      .fill('Remind a customer of an unpaid invoice.');
    // Leaving it written asks first: Keep editing stays, what was written kept. Started, the plan's
    // page opens without a question.
    await page.getByRole('link', { name: 'Outcomes', exact: true }).click();
    const leave = page.getByRole('alertdialog', { name: 'Discard this new plan?' });
    await expect(leave).toContainText('What you wrote and chose is not saved: no plan starts.');
    await leave.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page).toHaveURL(inATenantUrl(`${PLANS}/new`));
    await expect(page.getByLabel('Title')).toHaveValue('Dunning emails');
    // Two presses in one moment, before the request's state is drawn — what a double click lands as
    // when the machine is slow: one body sent (useOneAtATime).
    await page.getByRole('button', { name: 'Start planning' }).evaluate((button: HTMLElement) => {
      button.click();
      button.click();
    });

    await expect(page.getByRole('heading', { name: 'Dunning emails', level: 1 })).toBeVisible();
    const plans = await new StackApi(page).get<{
      items: { title: string; owner: { name: string }; reassignable: boolean }[];
    }>(PLANS);
    const made = plans.items.filter(({ title }) => title === 'Dunning emails');
    expect(made).toHaveLength(1);
    // Its owner read with the list's owners, named, and the member who owns it may reassign it.
    expect(made[0].owner.name).not.toBe('');
    expect(made[0].reassignable).toBe(true);
    await expect(page.getByText('Remind a customer of an unpaid invoice.')).toBeVisible();
    await expect(
      page
        .getByRole('navigation', { name: 'Plans' })
        .getByRole('region', { name: 'Planning' })
        .getByRole('link', { name: /^Dunning emails/ }),
    ).toContainText(
      // No Runner: its first turn is queued, then waits for one.
      /Planner is (drafting|waiting)/,
    );
    // A turn records the prompt its conversation runs when it starts, never while it waits: no
    // Runner took this one, so the plan has none recorded yet.
    const planId = new URL(page.url()).pathname.split('/').pop() ?? '';
    expect(await conversationPromptOf(planId)).toBeNull();

    await page.getByRole('button', { name: 'More actions for this plan' }).click();
    // The detail says the plan reassignable too: its menu offers it.
    await expect(page.getByRole('menuitem', { name: 'Reassign', exact: true })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Delete…' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete this plan?' });
    await expect(confirm).toContainText('Nothing is deleted on the ticket tracker');
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Deleted “Dunning emails”')).toBeVisible();
    await expect(page.getByRole('link', { name: /^Dunning emails/ })).toHaveCount(0);
  });

  test('Given two plans, when the member types a message in one and opens the other from the sidebar, then the other’s composer is empty; and a plan whose brief holds a heading cut by a lone carriage return opens', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const api = new StackApi(page);
    const planWith = (title: string, brief: string) =>
      api.create<PlanRow>('/plans', { title, projectIds: [project.id], brief });
    const first = await planWith('Composer one', 'Write the refund in the ledger.');
    await planWith('Composer two', '# Refunds\rWrite the refund in the ledger.');
    const composer = page.getByRole('textbox', { name: 'Your message to the planner' });
    const open = (title: string) =>
      page
        .getByRole('navigation', { name: 'Plans' })
        .getByRole('link', { name: new RegExp(`^${title}`) })
        .click();
    const shown = (title: string) =>
      expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();

    // Both read once, so that each opens at once from then on.
    await page.goto(`${PLANS}/${first.id}`);
    await shown('Composer one');
    await open('Composer two');
    await shown('Composer two');
    await expect(page.getByRole('heading', { name: 'Refunds' })).toBeVisible();
    await open('Composer one');
    await shown('Composer one');

    await expect(composer).toBeVisible();
    await composer.fill('Only for the first plan');
    await open('Composer two');
    await shown('Composer two');
    await expect(composer).toHaveValue('');
  });

  test('Given a published ticket a resolver took since the page read it, when the member starts it, then the start is refused under its button, naming the resolver that holds it, and no session is queued; read again, the card says where the ticket is and offers no start', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const plan = await planOf(page, project, 'Refunds by the resolver');
    const key = 'ACME-521';
    await seedPublished(plan.id, key);

    await page.goto(`${PLANS}/${plan.id}`);
    const detail = page.getByRole('complementary', { name: 'Details' });
    const start = detail.getByRole('button', { name: 'Start now' });
    await expect(start).toBeVisible();

    // The page stays on what it read: a resolver claims the ticket before the next read.
    const planRead = (url: URL) => url.pathname.endsWith(`/plans/${plan.id}`);
    await page.route(planRead, (route) => route.abort());
    await seedTicket({
      key,
      projectId: project.id,
      status: 'pushed',
      branch: `feat/${key}`,
      pullRequestId: null,
    });
    await start.click();
    await expect(detail.getByText(`${key} belongs to resolver 1`)).toBeVisible();
    await expect(page.getByText(`${key} queued on a resolver`)).toHaveCount(0);

    // Read again: the ticket is the resolver's, with no session of this start.
    await page.unroute(planRead);
    await page.reload();
    await expect(detail.getByText('Pushed · open the PR')).toBeVisible();
    await expect(start).toHaveCount(0);
    await expect(detail.getByRole('link', { name: 'implementation session' })).toHaveCount(0);
  });

  test('Given a window narrower than 1,100 px, when the member opens a plan, then its drafts and Publish are in a sheet, opened from Details', async ({
    page,
  }) => {
    const project = await projectOf(page);
    const plan = await planOf(page, project, 'Multi-currency invoices');
    await page.setViewportSize({ width: 1000, height: 800 });

    await page.goto(`${PLANS}/${plan.id}`);
    await expect(page.getByRole('complementary', { name: 'Details' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Details' }).click();
    const sheet = page.getByRole('dialog', { name: 'Details' });
    await expect(sheet.getByText('Write refunds as ledger lines')).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Publish 1 ticket' })).toBeEnabled();
  });
});
