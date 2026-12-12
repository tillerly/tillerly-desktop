import type { Locator, Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { createSuperAdmin, deleteBuiltinBlocksOf } from './support/platform';
import { dashboardPathOf, signIn } from './support/stack-api';

// The built-in blocks of the Prompt Studio's library, in the control panel under /admin (D178): a
// super admin makes one — a wrong id refused by the platform's schema —, moves it up, edits it and
// deletes it, the table following each change; a member is sent back to the dashboard.

// The password a super admin chooses by the link they are made with.
const PASSWORD = 'the password of the e2e super admin';

// The id every block this spec makes starts with.
const PREFIX = 'e2e-ui-';

// The block's text: one placeholder every actor fills, one only the Planner fills.
const TEXT = 'Check {{repoName}} against {{planTitle}}.';

// An id the platform's schema refuses (capitals and a space), and what the panel says of it: the
// panel checks the id with the platform's own contract before the API is asked.
const WRONG_ID = 'Not An Id';
const WRONG_ID_SAID = 'Enter lowercase words joined by hyphens, at most 60 characters.';
const ID_DESCRIPTION =
  'Lowercase words joined by hyphens, as testing or role-and-objective. It never changes.';

// The description the block is given when it is edited.
const EDITED_DESCRIPTION = 'Checks the change against the plan, line by line.';

// The names of the built-in blocks, as the table lists them.
const blockNamesOf = (page: Page): Promise<string[]> =>
  page.getByRole('row').locator('td:first-child').allTextContents();

// The block's text, typed in the Studio's editor as the keyboard does.
const typeText = async (page: Page, dialog: Locator, typed: string) => {
  await dialog.getByRole('textbox', { name: 'Text' }).click();
  await page.keyboard.insertText(typed);
};

// The built-in blocks of the Prompt Studio's library, in the control panel under /admin (07-PROMPTS.md
// §3, D178): a super admin opens them from the panel's header, makes one — a wrong id refused,
// its placeholders marked for the actors checked —, moves it up, edits it and deletes it; a member is
// sent back to the dashboard. The platform's schemas are the panel's alone: this spec drives
// them through the page, never imports them, as the end-to-end tests' imports are published.
test.describe('/admin/prompt-blocks: the built-in blocks in the control panel (D178)', () => {
  test('Given a super admin, when they open Prompt blocks from the header, are refused a wrong id, make a block, move it up, edit it and delete it, then the table follows each change', async ({
    page,
    request,
  }) => {
    await deleteBuiltinBlocksOf(request, PREFIX);
    const stamp = Date.now();
    const id = `${PREFIX}${stamp}`;
    const name = `Checked ${stamp}`;
    const link = await createSuperAdmin(
      request,
      `e2e-blocks-${stamp}@acme.example`,
      `Root ${stamp}`,
    );

    // Signed in by their link, on the organizations; the header offers Prompt blocks after them.
    await page.goto(dashboardPathOf(link));
    await page.getByLabel('New password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Set password' }).click();
    const pages = page.getByRole('navigation', { name: 'Control panel pages' });
    await expect(pages.getByRole('link')).toHaveText(['Organizations', 'Prompt blocks']);
    await expect(pages.getByRole('link', { name: 'Organizations' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await pages.getByRole('link', { name: 'Prompt blocks' }).click();
    await expect(page).toHaveURL(/\/admin\/prompt-blocks$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Prompt blocks' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'role-and-objective' })).toBeVisible();

    // New block: an id the platform's schema refuses is said, and nothing is made; the placeholder
    // only the Planner fills is marked until the Planner is checked.
    await page.getByRole('button', { name: 'New block' }).click();
    const dialog = page.getByRole('dialog', { name: 'New block' });
    await dialog.getByLabel('Id').fill(WRONG_ID);
    await dialog.getByRole('button', { name: 'Create block' }).click();
    await expect(dialog.getByText(WRONG_ID_SAID)).toBeVisible();
    await expect(dialog.getByLabel('Id')).toHaveAttribute('aria-invalid', 'true');
    // The refusal is read after the field's description, and the field has the focus (D191).
    await expect(dialog.getByLabel('Id')).toHaveAccessibleDescription(
      `${ID_DESCRIPTION} ${WRONG_ID_SAID}`,
    );
    await expect(dialog.getByLabel('Id')).toBeFocused();
    await dialog.getByLabel('Id').fill(id);
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByLabel('Description').fill('Checks the change against the plan.');
    await dialog.getByRole('checkbox', { name: 'Resolver' }).click();
    await typeText(page, dialog, TEXT);
    const unknown = dialog.locator('.cm-placeholder-unknown');
    await expect(unknown).toHaveText(['{{planTitle}}']);
    await dialog.getByRole('checkbox', { name: 'Planner' }).click();
    await expect(unknown).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Create block' }).click();
    await expect(dialog).toBeHidden();

    // Made last, for the Resolver and the Planner; moved up one place.
    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: id }) });
    await expect(row.getByRole('cell')).toHaveText([
      name,
      id,
      'Resolver, Planner',
      'Checks the change against the plan.',
      '',
    ]);
    expect((await blockNamesOf(page)).at(-1)).toBe(name);
    await page.getByRole('button', { name: `Move ${name} up` }).click();
    await expect.poll(async () => (await blockNamesOf(page)).at(-2)).toBe(name);

    // Edit opened from the row's menu and closed: the focus is back on the menu's button (focusBackTo).
    const actions = page.getByRole('button', { name: `Actions for ${name}` });
    await actions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(actions).toBeFocused();

    // Edited: its description changed and saved, the row says the new one, its id unchanged.
    await actions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const edit = page.getByRole('dialog', { name: `Edit ${name}` });
    await edit.getByLabel('Description').fill(EDITED_DESCRIPTION);
    await edit.getByRole('button', { name: 'Save block' }).click();
    await expect(edit).toBeHidden();
    await expect(row.getByRole('cell')).toHaveText([
      name,
      id,
      'Resolver, Planner',
      EDITED_DESCRIPTION,
      '',
    ]);

    // Deleted, once asked: gone from the table.
    await page.getByRole('button', { name: `Actions for ${name}` }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    const confirm = page.getByRole('alertdialog', { name: `Delete the block ${name}?` });
    await expect(
      confirm.getByText("Members' prompts that already contain this block keep their copy."),
    ).toBeVisible();
    await confirm.getByRole('button', { name: 'Delete block' }).click();
    await expect(page.getByRole('cell', { name: id })).toHaveCount(0);
  });

  test('Given a member, when they open Prompt blocks of the control panel, then the whole page is sent to the dashboard, which opens on their own work', async ({
    page,
  }) => {
    await signIn(page);

    await page.goto('/admin/prompt-blocks');

    await expect(page).toHaveURL(/\/work$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Prompt blocks' })).toHaveCount(0);
  });
});
