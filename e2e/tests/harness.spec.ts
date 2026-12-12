import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { signIn } from './support/stack-api';

// Settings › Harness in the browser, on a stack with no Runner: Claude Code in use and never
// checked, another model made the default and back with the default's switch locked, the plan usage
// and the cost by agent in the detail pane; and the organization's limit of tickets at once, moved
// to Settings › Organization, which the member's resolvers follow — lowering asks first.

// The row of Settings › Harness titled so.
const rowOf = (page: Page, title: string) => page.getByRole('region', { name: title });

// Settings › Harness: the setting rows saved as they change, the plan usage and the cost
// beside them; and the organization's limit of tickets at once, on Settings › Organization.
// The stack runs no Runner: the harness is never checked.
test.describe('Settings › Harness: the rows, the detail pane, and the limit moved to Organization', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await page.goto('/settings/harness');
  });

  test('Given Claude Code in use and never checked, when the member makes another model the default and back, then the default’s switch is locked at once, each in turn; the detail pane holds the plan usage and the cost by agent', async ({
    page,
  }) => {
    const harness = rowOf(page, 'Harness');
    await expect(harness.getByRole('radio', { name: /^Claude Code/ })).toBeChecked();
    await expect(harness).toContainText('not checked yet');
    await expect(
      rowOf(page, 'Account').getByRole('radio', { name: 'Claude account login' }),
    ).toHaveAttribute('aria-checked', 'true');

    const models = rowOf(page, 'Models');
    // The model that is the default now, by its badge, and another one enabled.
    const defaultRow = models
      .getByRole('listitem')
      .filter({ has: page.getByText('Default', { exact: true }) });
    const before = ((await defaultRow.textContent()) ?? '').replace(/Default$/, '').trim();
    const another = models.getByRole('button', { name: /^Make .* the default$/ }).first();
    const name = ((await another.getAttribute('aria-label')) ?? '')
      .replace(/^Make /, '')
      .replace(/ the default$/, '');
    await another.click();
    await expect(models.getByRole('switch', { name: `Enable ${name}` })).toBeDisabled();
    await expect(models.getByRole('switch', { name: `Enable ${before}` })).toBeEnabled();
    // Back to the default it had, so that the other specs find it.
    await models.getByRole('button', { name: `Make ${before} the default` }).click();
    await expect(models.getByRole('switch', { name: `Enable ${before}` })).toBeDisabled();

    const detail = page.getByRole('complementary', { name: 'Plan usage and cost' });
    await expect(detail.getByRole('region', { name: 'Plan usage' })).toContainText(
      'From /usage of Claude Code',
    );
    const cost = detail.getByRole('region', { name: 'Cost' });
    await expect(cost).toContainText('Last 7 days, by agent.');
    await expect(cost.getByRole('progressbar', { name: /^Planner: \$/ })).toBeVisible();
  });

  test('Given the organization’s limit raised on Settings › Organization, when the member goes one down then one up on Harness, then the first asks first and the second is saved at once; the limit, lowered back, asks first too', async ({
    page,
  }) => {
    // The limit is the organization's, an admin's, on Settings › Organization: no longer here.
    await expect(rowOf(page, 'Tickets worked at once')).toBeVisible();
    await expect(page.getByText('Most tickets a member works at once')).toHaveCount(0);

    // Raising it never asks: one step up on its stepper, a row of Settings › Organization.
    await page.goto('/settings/organization');
    const limitRow = rowOf(page, 'Tickets worked at once');
    // The value in the stepper, not the spinner the row shows while the actors are read.
    const limitValue = limitRow
      .getByRole('group', { name: 'Most tickets a member works at once' })
      .getByRole('status');
    await expect(limitValue).toHaveText(/^\d$/);
    const limit = Number(await limitValue.textContent());
    await limitRow.getByRole('button', { name: 'Raise the limit' }).click();
    await expect(limitValue).toHaveText(String(limit + 1));
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // A member who never chose works the limit (ResolverSlotsUtils): one more than before.
    await page.goto('/settings/harness');
    const tickets = rowOf(page, 'Tickets worked at once');
    const value = tickets.getByRole('status');
    await expect(tickets).toContainText(`allows up to ${limit + 1}.`);
    await expect(value).toHaveText(String(limit + 1));
    await expect(tickets.getByRole('button', { name: 'Work more tickets at once' })).toBeDisabled();
    await tickets.getByRole('button', { name: 'Work fewer tickets at once' }).click();
    const ask = page.getByRole('alertdialog');
    await expect(ask).toContainText(`Lower your resolvers to ${limit}?`);
    await ask.getByRole('button', { name: `Lower to ${limit}` }).click();
    await expect(value).toHaveText(String(limit));
    await expect(tickets).toContainText(
      limit === 1 ? 'Resolver 1. A ticket stays' : `Resolver 1 to Resolver ${limit}.`,
    );
    await tickets.getByRole('button', { name: 'Work more tickets at once' }).click();
    await expect(value).toHaveText(String(limit + 1));
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // The limit as it was, which brings the member back to it: lowering asks first.
    await page.goto('/settings/organization');
    await limitRow.getByRole('button', { name: 'Lower the limit' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: `Lower to ${limit}` })
      .click();
    await expect(limitValue).toHaveText(String(limit));
  });
});
