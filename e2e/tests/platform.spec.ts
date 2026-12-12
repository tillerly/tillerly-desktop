import { expect, test } from './support/answers';
import { createSuperAdmin } from './support/platform';
import { dashboardPathOf } from './support/stack-api';

// The control panel under /admin (D116, D178): a super admin made from the server sets their
// password by its link, lands on the organizations, makes one and invites its first admin, an
// address of nothing said not found; nobody signed in gets the panel's own sign-in, and a super
// admin changes their password from its header.

// The password a super admin chooses by the link they are made with.
const PASSWORD = 'the password of the e2e super admin';

// The page header's height of the design (01-PRINCIPLES §1), which the panel's own header takes.
const HEADER_PX = 52;

// The control panel's home: /admin, with its slash or without (the router writes it without).
const PANEL_HOME = /\/admin\/?$/;

// What the panel says of an invitation with no email: the platform's schema, checked before the API.
const NO_EMAIL_SAID = 'Enter an email address.';

// The control panel (D116), an application of its own under /admin at the dashboard's origin (D178),
// in its frame: a super admin made from the server sets their password on the dashboard's page
// of their link, is sent on to the panel, lands on the organizations, makes one and opens it under the
// way to it, its lists labelled and counted, and invites its first admin; an address of nothing under
// the panel is said not found,
// with the way back; the dashboard sends a super admin to the panel again.
test.describe('/admin: the control panel, an application of its own (D116, D178)', () => {
  test('Given a super admin made from the server, when they set their password by its link, then the dashboard sends them to the panel under /admin, under a header of 52 px; a new organization opens under the way to it with its lists counted and its first admin invited, an address of nothing is not found, and the dashboard sends them back to the panel', async ({
    page,
    request,
  }) => {
    const stamp = Date.now();
    const link = await createSuperAdmin(
      request,
      `e2e-super-${stamp}@acme.example`,
      `Root ${stamp}`,
    );
    const organization = `Acme ${stamp}`;

    // Their password, set by the link on the dashboard: signed in, sent on to the panel.
    await page.goto(dashboardPathOf(link));
    await page.getByLabel('New password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Set password' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();
    await expect(page).toHaveURL(PANEL_HOME);
    await expect(page).toHaveTitle('Tillerly · Control panel');
    const header = await page.getByRole('banner').boundingBox();
    expect(header?.height).toBe(HEADER_PX);

    // A new organization, opened from its row: its title the way to it, each list labelled and counted.
    await page.getByRole('button', { name: 'New organization' }).click();
    const dialog = page.getByRole('dialog', { name: 'New organization' });
    await dialog.getByLabel('Name').fill(organization);
    await dialog.getByRole('button', { name: 'Create organization' }).click();
    await page.getByRole('link', { name: organization }).click();
    await expect(page).toHaveURL(/\/admin\/organizations\/[^/]+$/);
    const title = page.getByRole('heading', { level: 1, name: new RegExp(`${organization}$`) });
    await expect(title).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'People 0' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Teams 0' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Open invitations 0' })).toBeVisible();

    // Its first admin invited: an empty email said, then the invitation ready and counted.
    const invitee = `e2e-first-admin-${stamp}@acme.example`;
    await page.getByRole('button', { name: 'Invite' }).click();
    const invite = page.getByRole('dialog', { name: 'Invite a person' });
    await expect(invite.getByLabel('Role in the organization')).toHaveValue('admin');
    await invite.getByRole('button', { name: 'Create invitation' }).click();
    await expect(invite.getByText(NO_EMAIL_SAID)).toBeVisible();
    await invite.getByLabel('Email').fill(invitee);
    await invite.getByRole('button', { name: 'Create invitation' }).click();
    const ready = page.getByRole('dialog', { name: 'Invitation ready' });
    await expect(ready.getByText(`Send this link to ${invitee}.`, { exact: false })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ready).toBeHidden();
    await expect(page.getByRole('heading', { level: 2, name: 'Open invitations 1' })).toBeVisible();
    const invitation = page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: invitee, exact: true }) });
    await expect(invitation.getByRole('cell').nth(1)).toHaveText('The organization · Admin');
    await expect(invitation.getByRole('cell').nth(2)).toHaveText('A super admin');

    // Back by the way to it; the registry read again from its address, the panel's own, its row
    // counting the open invitation: organization, admins, members, teams, open invitations.
    await title.getByRole('link', { name: 'Organizations' }).click();
    await expect(page).toHaveURL(PANEL_HOME);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();
    const summary = page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: organization, exact: true }) });
    await expect(summary.getByRole('cell').nth(4)).toHaveText('1');

    // An address of nothing under the panel: not found in its frame, with the address and the way back.
    await page.goto('/admin/nothing-here');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByText('/admin/nothing-here')).toBeVisible();
    await expect(page.getByRole('banner').getByText('Control panel')).toBeVisible();
    await page.getByRole('link', { name: 'Go to the organizations' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();

    // On a narrow window the header's pages scroll inside it, never under the person's name.
    await page.setViewportSize({ width: 390, height: 800 });
    const pagesBox = await page
      .getByRole('navigation', { name: 'Control panel pages' })
      .boundingBox();
    const nameBox = await page
      .getByRole('button', { name: new RegExp(`Root ${stamp}`) })
      .boundingBox();
    expect((pagesBox?.x ?? 0) + (pagesBox?.width ?? 0)).toBeLessThanOrEqual(nameBox?.x ?? 0);
    await page.setViewportSize({ width: 1280, height: 720 });

    // The dashboard has no frame for a super admin: it sends them to the panel.
    await page.goto('/work');
    await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();
    await expect(page).toHaveURL(PANEL_HOME);
  });

  test('Given nobody signed in, when the panel opens, then its own sign-in page opens; signed in as a super admin, the page asked opens, and their password is changed from its header — a route of the phase 2 a super admin keeps, holding no entitlement', async ({
    page,
    request,
  }) => {
    const stamp = Date.now();
    const email = `e2e-panel-sign-in-${stamp}@acme.example`;
    const link = await createSuperAdmin(request, email, `Root ${stamp}`);
    await page.goto(dashboardPathOf(link));
    await page.getByLabel('New password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Set password' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();
    await page.context().clearCookies();

    await page.goto('/admin/prompt-blocks');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
    await expect(
      page.getByText('The control panel, for the super admins of the platform.'),
    ).toBeVisible();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Prompt blocks' })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/prompt-blocks$/);

    // Their password, changed from the header's menu: never refused ONLINE_ENTITLEMENT_REQUIRED.
    await page.getByRole('button', { name: `Root ${stamp}` }).click();
    await page.getByRole('menuitem', { name: 'Change password' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change your password' });
    await dialog.getByLabel('Current password').fill(PASSWORD);
    await dialog.getByLabel('New password').fill(`${PASSWORD} changed`);
    await dialog.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed.')).toBeVisible();
    await expect(dialog).toHaveCount(0);
  });
});
