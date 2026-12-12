import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { filmedContext } from './support/contexts';
import { DEVELOPER } from '../stack/stack.constants';
import { signIn } from './support/stack-api';
import { staysInTeam } from './support/teams';

// Settings › Teams (D151): a team made and filtered by, the admin put in it, taken out and put
// back, each step shown at once and both stays kept, their detail saying what they are doing; and
// an invitation into Development, its link copied and offering to join on the two halves of Sign
// in, revoked after asking.

// The member's own row: they are the organization's admin, and its team Development's (the seed).
const ownRow = (page: Page) => page.getByRole('listitem').filter({ hasText: '(you)' });

// Settings › Teams: the members filtered by team, the member chosen beside them with their
// roles, their teams and what they are doing, and the invitations made in a row under them, their
// link copied at once.
test.describe('Settings › Teams: the members by team, the member chosen, the invitations', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await page.goto('/settings/teams');
  });

  test('Given the organization’s admin, when they make a team, filter by it, put themselves in it from their detail, take themselves out and put themselves back, then each step shows at once and the team keeps both stays; the detail says what they are doing', async ({
    page,
  }) => {
    const own = ownRow(page);
    await expect(own).toContainText('Organization admin');
    await expect(own).toContainText('Development');

    // A team made: an option of the filter, empty.
    const name = `Payments ${Date.now()}`;
    await page.getByRole('button', { name: 'New team' }).click();
    const dialog = page.getByRole('dialog', { name: 'New team' });
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByRole('button', { name: 'Create team' }).click();
    await page.getByRole('radio', { name: `${name} 0` }).click();
    await expect(page).toHaveURL(/\?team=/);
    await expect(page.getByText('No one in this team yet.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: `Rename ${name}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a member' })).toBeVisible();

    // Every member again, and the signed-in member chosen: in the URL, beside the list.
    await page.getByRole('radio', { name: /^All \d+$/ }).click();
    await own.getByRole('link').click();
    await expect(page).toHaveURL(/\/settings\/teams\/members\/[^/?]+$/);
    const detail = page.getByRole('complementary', { name: 'Member' });
    await expect(detail.getByText('Enabled projects')).toBeVisible();
    await expect(detail.getByText('Cost, last 7 days')).toBeVisible();
    await expect(detail.getByText(/You see their work, not their secrets/)).toBeVisible();
    // An admin does not deactivate themselves, nor makes their own password link.
    await expect(detail.getByRole('button', { name: 'Deactivate' })).toHaveCount(0);

    // Put in the new team from the detail, as a member of it, then taken out once asked.
    await detail.getByLabel('Add to a team').selectOption({ label: name });
    await expect(detail.getByLabel(`Role in ${name}`)).toHaveValue('member');
    await expect(own).toContainText(name);
    await detail.getByRole('button', { name: new RegExp(`^Remove .* from ${name}$`) }).click();
    const ask = page.getByRole('alertdialog');
    await expect(ask).toContainText(`from ${name}?`);
    await ask.getByRole('button', { name: 'Remove' }).click();
    await expect(detail.getByLabel(`Role in ${name}`)).toHaveCount(0);
    await expect(own).not.toContainText(name);

    // Put back: in the team once, and the team keeps both stays, the first closed (D151).
    await detail.getByLabel('Add to a team').selectOption({ label: name });
    await expect(detail.getByLabel(`Role in ${name}`)).toHaveCount(1);
    await page.getByRole('radio', { name: `${name} 1` }).click();
    await expect(page.getByRole('radio', { name: `${name} 1` })).toBeChecked();
    await expect(own).toHaveCount(1);
    expect(await staysInTeam(name, DEVELOPER.email)).toEqual([{ left: true }, { left: false }]);
  });

  test('Given the organization’s admin, when they invite an email into Development, then its link is copied and the invitation is listed — the link, opened signed out, offers to join on the two halves of Sign in —; revoked, it asks first and leaves the list', async ({
    page,
    browser,
  }) => {
    const email = `e2e-${Date.now()}@acme.example`;
    const form = page.getByRole('form', { name: 'Invite a person' });
    await form.getByLabel('Email').fill(email);
    await expect(form.getByLabel('Team', { exact: true })).toHaveValue(/.+/);
    await form.getByRole('button', { name: 'Create invitation' }).click();

    await expect(
      page.getByText(`Invitation made for ${email}, its link copied.`, { exact: false }),
    ).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toMatch(/\/join#/);

    // Opened by the person invited, in a browser signed in as nobody: their name and a password.
    const elsewhere = await filmedContext(browser);
    const join = await elsewhere.newPage();
    // Its path and token, on the dashboard's origin: the link names the host the API was told.
    const { pathname, hash } = new URL(link);
    await join.goto(new URL(`${pathname}${hash}`, page.url()).toString());
    await expect(join.getByRole('heading', { level: 1, name: 'Join Development' })).toBeVisible();
    await expect(join.getByText(`${email} is invited as`)).toBeVisible();
    await expect(join.getByText('Keep the decisions.')).toBeVisible();
    await expect(join.getByRole('textbox', { name: 'Your name' })).toBeVisible();
    await expect(join.getByRole('button', { name: 'Join' })).toBeVisible();
    await elsewhere.close();
    await expect(form.getByLabel('Email')).toHaveValue('');
    const invitation = page.getByRole('listitem', { name: email });
    await expect(invitation).toContainText('Development · Member · invited by');

    await invitation.getByRole('button', { name: `Revoke the invitation of ${email}` }).click();
    const ask = page.getByRole('alertdialog');
    await expect(ask).toContainText(`Revoke the invitation of ${email}?`);
    await ask.getByRole('button', { name: 'Revoke' }).click();
    await expect(invitation).toHaveCount(0);
  });
});
