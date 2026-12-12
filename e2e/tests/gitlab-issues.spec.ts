import { expect, test } from './support/answers';
import { START_WORKFLOW, startDetailOf, startRowOf, TICKET_PAGE } from './support/builder';
import { chooseProject } from './support/projects';
import { signIn, StackApi } from './support/stack-api';

// GitLab's issues as a project's Tickets (D162), on the fake GitLab: the open labelled issue listed
// on Start Workflow in the current sprint, linked to GitLab and started, the closed and the
// unlabelled ones left out, the list kept to a narrow window, and the epics of its group and of the
// group above offered to a plan.

// The fake GitLab's project no other spec imports: its issues #12 (open, under its group's epic,
// in the current iteration), #13 (closed) and #14 (no label).
const PAYOUTS = 'acme/platform/payouts';
const KEY = 'acme/platform/payouts#12';
const CLOSED_KEY = 'acme/platform/payouts#13';
const UNLABELLED_KEY = 'acme/platform/payouts#14';

// GitLab's issues as a project's Tickets (D162): read with the GitLab card's one token, an
// issue's key its full reference, its sprint its iteration, and its group's epics offered to a
// plan, read over GraphQL.
test.describe('GitLab’s issues: a project’s tickets on GitLab, listed and started in the Builder, and its group’s epics offered to a plan', () => {
  // First: the test after it starts the issue, and a ticket in the Builder is no longer listed.
  test('Given a GitLab project whose Tickets are its issues, when the member opens Start Workflow on a window 360 px wide, then the list keeps to the window: the key is cut at 40% of it and named whole on hover, and the summary keeps its room', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitLab();
    const [payouts] = await api.importRepositories([PAYOUTS], 'gitlab');
    await api.write('PATCH', `/projects/${payouts.id}`, { enabled: true });
    await api.ticketsOnGitLab(payouts.id, null, 'tillerly');
    await page.setViewportSize({ width: 360, height: 720 });

    await page.goto(START_WORKFLOW);

    const list = page.getByRole('list', { name: 'Tickets of your projects' });
    await expect(startRowOf(page, KEY)).toBeVisible();
    expect(await list.evaluate((rows) => rows.scrollWidth <= rows.clientWidth)).toBe(true);
    await expect(startRowOf(page, KEY).getByText(KEY, { exact: true })).toHaveAttribute(
      'title',
      KEY,
    );
    await expect(startRowOf(page, KEY).getByText('Refund a partial capture')).toBeVisible();
  });

  test('Given a GitLab project in a group of a group whose Tickets are its own issues with a label, when the member configures it, then the field is its Issues project, filled with its own path; and on Start Workflow its open labelled issue is listed in the current sprint, linked to its page on GitLab, and starts', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitLab();
    const [payouts] = await api.importRepositories([PAYOUTS], 'gitlab');
    await api.write('PATCH', `/projects/${payouts.id}`, { enabled: true });
    // No Issues project named: the project's own issues, GitLab's tracker says (defaultProjectKeyOf).
    await api.ticketsOnGitLab(payouts.id, null, 'tillerly');

    await page.goto('/settings/projects');
    const project = await chooseProject(page, payouts.name);
    await expect(project.getByRole('textbox', { name: 'Issues project' })).toHaveValue(PAYOUTS);
    await expect(
      project.getByText(
        'group/project, its subgroups included. Empty: the issues of this project.',
      ),
    ).toBeVisible();

    await page.goto(START_WORKFLOW);

    // The open issue with the label is listed; the closed one and the one with no label are not.
    await expect(startRowOf(page, KEY)).toBeVisible();
    await expect(startRowOf(page, KEY)).toContainText('Sprint 48');
    // Its key is read whole, its number included: the key's column is as wide as the longest key.
    const keyCell = startRowOf(page, KEY).getByText(KEY, { exact: true });
    expect(await keyCell.evaluate((cell) => cell.scrollWidth <= cell.clientWidth)).toBe(true);
    await expect(startRowOf(page, CLOSED_KEY)).toHaveCount(0);
    await expect(startRowOf(page, UNLABELLED_KEY)).toHaveCount(0);

    // Its key links to its page on GitLab, the project's path kept a path.
    await startRowOf(page, KEY).click();
    const detail = startDetailOf(page);
    await expect(detail.getByRole('link', { name: KEY })).toHaveAttribute(
      'href',
      'https://gitlab.com/acme/platform/payouts/-/issues/12',
    );

    await detail.getByRole('button', { name: 'Start Workflow' }).click();

    await expect(
      page.getByText(`${KEY} is in the Builder: the planner reads it next`),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await page.waitForURL(TICKET_PAGE);
    await expect(page.getByText(payouts.name).first()).toBeVisible();
  });

  test('Given a GitLab project whose Tickets are its issues, when the member starts a plan on it and opens its epic, then the open epics of its group and of the group above are offered, each by its key group&iid, the most recently updated first', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitLab();
    const [payouts] = await api.importRepositories([PAYOUTS], 'gitlab');
    await api.write('PATCH', `/projects/${payouts.id}`, { enabled: true });
    await api.ticketsOnGitLab(payouts.id, null, 'tillerly');

    await page.goto('/plans/new');
    await page.getByRole('checkbox', { name: payouts.name }).check();
    await page.getByRole('combobox', { name: 'Epic' }).click();

    const options = page.getByRole('option');
    await expect(options.filter({ hasText: 'acme/platform&5' })).toContainText('Checkout redesign');
    await expect(options.filter({ hasText: 'acme&2' })).toContainText('Payments platform');
    // The group above's epic was updated last: it comes first, though GitLab answered it second.
    const offered = await options.allTextContents();
    expect(offered.findIndex((option) => option.includes('acme&2'))).toBeLessThan(
      offered.findIndex((option) => option.includes('acme/platform&5')),
    );
  });
});
