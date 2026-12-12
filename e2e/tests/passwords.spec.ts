import type { Browser, Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { filmedContext } from './support/contexts';
import { dashboardPathOf, signIn } from './support/stack-api';
import { membershipsOf } from './support/teams';

// A password link (/password): an admin makes the link of a member who joined, the member sets a
// new password by it on the two halves of Sign in, is signed in and their other sign-in ends; then
// they change it from their menu.

// The password the person chooses when they join, then the one a password link sets.
const FIRST_PASSWORD = 'the first password of the e2e';
const NEW_PASSWORD = 'the new password of the e2e';
// The one they change it to from their menu.
const CHANGED_PASSWORD = 'the changed password of the e2e';

// A link the API wrote, opened on the dashboard's origin.
const onDashboard = (link: string, page: Page): string =>
  new URL(dashboardPathOf(link), page.url()).toString();

// A browser of its own, signed in as nobody, on the link.
const openedSignedOut = async (browser: Browser, url: string): Promise<Page> => {
  const context = await filmedContext(browser);
  const opened = await context.newPage();
  await opened.goto(url);
  return opened;
};

// The page a password link opens: an admin makes the link of a member who joined,
// the member sets a new password by it — on the two halves of Sign in — and their other sign-ins end.
test.describe('/password: a password link, on the two halves of Sign in', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('Given a member who joined, when the admin makes their password link and the member opens it signed out, then it asks the new password beside the product, signs them in, and ends their other sign-in; then they change it from their menu', async ({
    page,
    browser,
  }) => {
    await signIn(page);
    await page.goto('/settings/teams');
    const stamp = Date.now();
    const email = `e2e-password-${stamp}@acme.example`;
    const name = `Grace ${stamp}`;

    // Invited, then joined with a name and a first password: signed in in a browser of their own.
    const form = page.getByRole('form', { name: 'Invite a person' });
    await form.getByLabel('Email').fill(email);
    await form.getByRole('button', { name: 'Create invitation' }).click();
    await expect(form.getByLabel('Email')).toHaveValue('');
    const invitation = await page.evaluate(() => navigator.clipboard.readText());
    const joined = await openedSignedOut(browser, onDashboard(invitation, page));
    await joined.getByRole('textbox', { name: 'Your name' }).fill(name);
    await joined.getByLabel('Choose a password').fill(FIRST_PASSWORD);
    await joined.getByRole('button', { name: 'Join' }).click();
    await expect(joined.getByRole('link', { name: 'Open the dashboard' })).toBeVisible();
    // A member of the organization, and of their own tenant, made with them.
    expect(await membershipsOf(email)).toEqual([
      { kind: 'organization', role: 'member' },
      { kind: 'personal', role: null },
    ]);

    // Their password link, made from their detail by the admin.
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
    const detail = page.getByRole('complementary', { name: 'Member' });
    await detail.getByRole('button', { name: 'Password link' }).click();
    const dialog = page.getByRole('dialog', { name: `Password link for ${name}` });
    const field = dialog.getByRole('textbox', { name: 'Password link' });
    await expect(field).toHaveValue(/\/password#/);
    const link = await field.inputValue();
    await dialog.getByRole('button', { name: 'Done' }).click();

    // Opened signed out: the product on one half, whose link it is and the new password on the other.
    const reset = await openedSignedOut(browser, onDashboard(link, page));
    await expect(reset.getByRole('heading', { level: 1, name: 'Set your password' })).toBeVisible();
    await expect(reset.getByText('Keep the decisions.')).toBeVisible();
    await expect(reset.getByText(`For ${email}.`)).toBeVisible();
    await reset.getByLabel('New password').fill(NEW_PASSWORD);
    await reset.getByRole('button', { name: 'Set password' }).click();

    // Signed in by it, as themselves, in the frame; the sign-in of the browser they joined from has ended.
    await expect(reset.getByRole('button', { name: `Open the menu of ${name}` })).toBeVisible();
    await expect(reset).not.toHaveURL(/\/password/);
    await joined.goto(new URL('/work', page.url()).toString());
    await expect(joined.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();

    // Then changed from their menu: the current password kept while the new one is typed, both sent.
    await reset.getByRole('button', { name: `Open the menu of ${name}` }).click();
    await reset.getByRole('menuitem', { name: 'Change password' }).click();
    const change = reset.getByRole('dialog', { name: 'Change your password' });
    await change.getByLabel('Current password').fill(NEW_PASSWORD);
    await change.getByLabel('New password').fill(CHANGED_PASSWORD);
    await expect(change.getByLabel('Current password')).toHaveValue(NEW_PASSWORD);
    await change.getByRole('button', { name: 'Change password' }).click();
    await expect(reset.getByText('Password changed.')).toBeVisible();
    await expect(change).toHaveCount(0);

    await reset.context().close();
    await joined.context().close();
  });
});
