import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';
import { signIn, StackApi } from './support/stack-api';
import { ANTHROPIC_ACCEPTED_KEY } from '../vendors/vendors.constants';

// Settings › Harness in the browser, on a stack with no Runner: Claude Code in use and never
// checked, Claude Opus 5.6 the catalogue's default beside Sonnet 5.6 and the 5.5 models, another
// model made the default and back with the default's switch locked, the plan usage
// and the cost by agent in the detail pane; and the organization's limit of tickets at once, moved
// to Settings › Organization, which the member's resolvers follow — lowering asks first; Replace and
// the limit's stepper by the keyboard, the focus kept (D230).

// How many times the keyboard raises the organization's limit before lowering it back.
const RAISED_STEPS = 2;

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

  test('Given the member choosing the Anthropic API key, when they save a key Anthropic refuses and then one it accepts, then each save tests it and the key says what Anthropic answered, never to set an expiry it has none of; back on the account login (D216)', async ({
    page,
  }) => {
    const account = rowOf(page, 'Account');
    await account.getByRole('radio', { name: 'Anthropic API key' }).click();
    await account.getByLabel('API key').fill('sk-ant-e2e-wrong-key');
    await account.getByRole('button', { name: 'Save and test' }).click();
    await expect(
      account.getByText(
        'Anthropic refused the API key (401): check it, or make another on console.anthropic.com',
      ),
    ).toBeVisible();

    // By the keyboard (D230): Replace moves the focus to the form's first field, and the key saved
    // brings it back to Replace.
    const replace = account.getByRole('button', { name: 'Replace' });
    await expect(replace).toBeVisible();
    await replace.focus();
    await page.keyboard.press('Enter');
    await expect(account.getByLabel('API key')).toBeFocused();
    await page.keyboard.type(ANTHROPIC_ACCEPTED_KEY);
    await page.keyboard.press('Enter');
    await expect(account.getByText('Works')).toBeVisible();
    await expect(account.getByRole('button', { name: 'Replace' })).toBeFocused();
    // The key has no expiry the member knows: nothing asks for one, nor advises setting it.
    await expect(account.getByText(/set it to be warned/)).toHaveCount(0);
    await expect(account.getByLabel('Expires on')).toHaveCount(0);

    await account.getByRole('radio', { name: 'Claude account login' }).click();
    await expect(account.getByRole('radio', { name: 'Claude account login' })).toBeChecked();
    // Saved: the switch answers again, the account's words under it.
    await expect(account.getByRole('radio', { name: 'Anthropic API key' })).toBeEnabled();
    await expect(
      account.getByText(/The agents use the account you are logged in with/),
    ).toBeVisible();
  });

  test('Given a refused API key kept while the account login is chosen again, when any page is read, then no alert speaks of the key: it stops nothing (D232)', async ({
    page,
  }) => {
    // No key stored, whatever an earlier test saved: the form asks one.
    const api = new StackApi(page);
    const claude = (await api.get<HarnessView[]>('/harnesses')).find(({ key }) => key === 'claude');
    await api.write('DELETE', `/harnesses/${claude?.id ?? ''}/credential`);
    await page.reload();
    const account = rowOf(page, 'Account');
    await account.getByRole('radio', { name: 'Anthropic API key' }).click();
    await account.getByLabel('API key').fill('sk-ant-e2e-wrong-key');
    await account.getByRole('button', { name: 'Save and test' }).click();
    await expect(account.getByText(/Anthropic refused the API key \(401\)/)).toBeVisible();
    const keyAlert = page.getByText('Claude Code credential refused');
    await page.reload();
    await expect(keyAlert).toBeVisible();

    await account.getByRole('radio', { name: 'Claude account login' }).click();
    await expect(account.getByRole('radio', { name: 'Claude account login' })).toBeChecked();
    await page.reload();

    await expect(account.getByRole('radio', { name: 'Claude account login' })).toBeChecked();
    await expect(keyAlert).toHaveCount(0);
  });

  test('Given Claude Code in use and never checked, when the member makes another model the default and back, then the default’s switch is locked at once, each in turn; the detail pane holds the plan usage and the cost by agent', async ({
    page,
  }) => {
    const harness = rowOf(page, 'Harness');
    await expect(harness.getByRole('radio', { name: /^Claude Code/ })).toBeChecked();
    await expect(harness).toContainText('not checked yet');
    // One state said: never checked, the CLI is not said missing beside it.
    await expect(page.getByText(/^Not checked yet/).first()).toBeVisible();
    await expect(page.getByText('CLI not found')).toHaveCount(0);
    // Where the Runner looks for the CLI, as the catalogue says it: PATH, then where its installer
    // put it — never an editor's extension (D176).
    const claude = (
      await new StackApi(page).get<
        { key: string; description: string; guidance: { cliLookup: string } }[]
      >('/harnesses')
    ).find((each) => each.key === 'claude');
    expect(claude?.guidance.cliLookup).toBe('path_then_installers');
    expect(claude?.description).toBe(
      'Anthropic Claude Code CLI: the claude in PATH, or where its installer put it.',
    );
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

  test('Given Claude Code in use by a member on the catalogue’s default model, when they open Settings › Harness, then Claude Opus 5.6 is the default with its switch locked, Claude Sonnet 5.6 is enabled and may be made the default, and Claude Opus 5.5 and Claude Sonnet 5.5 are still listed', async ({
    page,
  }) => {
    const models = rowOf(page, 'Models');
    const modelRow = (name: string) => models.getByRole('listitem').filter({ hasText: name });

    await expect(modelRow('Claude Opus 5.6').getByText('Default', { exact: true })).toBeVisible();
    await expect(models.getByRole('switch', { name: 'Enable Claude Opus 5.6' })).toBeDisabled();
    await expect(models.getByRole('switch', { name: 'Enable Claude Sonnet 5.6' })).toBeChecked();
    await expect(
      models.getByRole('button', { name: 'Make Claude Sonnet 5.6 the default' }),
    ).toBeVisible();
    await expect(modelRow('Claude Opus 5.5')).toBeVisible();
    await expect(modelRow('Claude Sonnet 5.5')).toBeVisible();
  });

  test('Given the organization’s limit, when the member raises it by the keyboard twice, then each Enter steps once its write is done, the focus staying on Raise; lowered back, it asks first (D230)', async ({
    page,
  }) => {
    await page.goto('/settings/organization');
    const limitRow = rowOf(page, 'Tickets worked at once');
    const limitValue = limitRow
      .getByRole('group', { name: 'Most tickets a member works at once' })
      .getByRole('status');
    await expect(limitValue).toHaveText(/^\d$/);
    const limit = Number(await limitValue.textContent());
    const raise = limitRow.getByRole('button', { name: 'Raise the limit' });
    await expect(raise).toBeVisible();
    await raise.focus();

    // The stack starts the limit at the resolver's default and every test puts it back, so two steps
    // stay under the API's bound: Raise refused at the bound fails here, naming it.
    for (let step = 1; step <= RAISED_STEPS; step += 1) {
      await expect(raise).toBeEnabled();
      await expect(raise).not.toHaveAttribute('aria-busy', 'true');
      await page.keyboard.press('Enter');
      await expect(limitValue).toHaveText(String(limit + step));
      await expect(raise).toBeFocused();
    }

    // Back to where it was: lowering asks first, each step.
    for (let step = RAISED_STEPS - 1; step >= 0; step -= 1) {
      const lower = limitRow.getByRole('button', { name: 'Lower the limit' });
      await expect(lower).toBeVisible();
      await lower.click();
      const confirm = page
        .getByRole('alertdialog')
        .getByRole('button', { name: `Lower to ${limit + step}` });
      await expect(confirm).toBeVisible();
      await confirm.click();
      await expect(limitValue).toHaveText(String(limit + step));
    }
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
    // D58: a member who never chose works the limit, which its hint says.
    await expect(
      limitRow.getByText(
        /One who never chose works the limit itself, so raising it raises theirs\.$/,
      ),
    ).toBeVisible();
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
