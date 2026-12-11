import { expect, test } from './support/answers';
import { signIn } from './support/stack-api';

// Settings › Organization (D119): what holds for everyone in the organization, in setting rows
// saved as they change. The limit of tickets at once is driven with the member's own, in
// harness.spec.ts; here, the log retention.
test.describe('Settings › Organization: its setting rows (D119)', () => {
  test('Given an organization admin, when they keep the logs longer, then it is saved at once; and when they bring it back, it asks first, then keeps it', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/settings/organization');

    await expect(
      page.getByRole('heading', { name: 'Organization settings', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Tickets worked at once' })).toBeVisible();
    const retention = page.getByRole('region', { name: 'Log retention' });
    const keep = retention.getByRole('combobox', { name: 'Keep the logs for' });
    await expect(keep).toBeEnabled();
    const days = await keep.inputValue();

    // Longer, then back: the retention the stack had, so that no log of another spec goes.
    await keep.selectOption('365');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(keep).toHaveValue('365');
    await expect(keep).toBeEnabled();

    await keep.selectOption(days);
    const ask = page.getByRole('alertdialog', { name: `Delete the logs older than ${days} days?` });
    await expect(ask).toContainText('cannot be brought back');
    await ask.getByRole('button', { name: `Keep ${days} days` }).click();
    await expect(keep).toHaveValue(days);

    // Read again from the API: what was saved.
    await page.reload();
    await expect(
      page.getByRole('region', { name: 'Log retention' }).getByRole('combobox'),
    ).toHaveValue(days);
  });
});
