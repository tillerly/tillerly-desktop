import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { startWithNoResolverPrompt } from './support/prompts';
import { seedPromptedSession } from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type { PromptLibraryRow, PromptRow, PromptVersionRow } from './support/support.interface';

// Prompts in the browser: from the sidebar to the Triage's Library, the four actors, the Resolver's
// empty Library and its Default prompt, Customize default opening the Studio, the Library with
// `?prompt=` listing it with no version, a version saved through the API then activated and
// confirmed (Runs now, Active, the sidebar's line), Archive refused on the prompt that runs, Back
// to the default, Archive; an unknown actor's Page not found; three seeded sessions whose Prompt
// fact says "Careful resolver v1" — a link opening that version read-only in the Studio —, "Custom
// (first version)" and "Default".
//
// The id of the prompt the Studio shows: /prompts/resolver/<id>.
const promptIdOf = (page: Page): string => new URL(page.url()).pathname.split('/').at(-1) ?? '';

// The Prompt Library (design/dashboard/07-PROMPTS.md), in the sidebar after Policies: the four
// actors in the sidebar, what each runs, the member's Custom prompts and the Default prompt; a
// session's page names the prompt it ran and links to it.
test.describe('Prompts: the Prompt Library of each actor', () => {
  test('Given the member on Prompts, opened from the sidebar, when they read the Triage’s Default prompt — a placeholder link its words alone —, choose the Resolver, create a prompt from the default, activate its version, go back to the default and archive it, then each state says so', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    await page.goto('/policies');
    const sidebar = page.locator('[data-sidebar="sidebar"]');
    await sidebar.getByRole('link', { name: 'Prompts', exact: true }).click();

    // Prompts opens on the Triage; the four actors in the sidebar, each on its Default prompt.
    await expect(page).toHaveURL(/\/prompts\/triage$/);
    await expect(page.getByRole('heading', { name: 'Triage', level: 1 })).toBeVisible();
    const actors = page.getByRole('navigation', { name: 'Agents' });
    await expect(actors.getByRole('link')).toHaveText([
      /^Triage/,
      /^Resolver/,
      /^Planner/,
      /^Publisher/,
    ]);
    await expect(actors.getByText('Default prompt')).toHaveCount(4);
    // The Triage's Default prompt beside: its report's trace is a placeholder, read as its words
    // alone — never a link that would open a page of the dashboard of that name.
    const triagePrompt = page.getByRole('complementary', { name: 'Prompt' });
    await expect(triagePrompt.getByText('View Trace', { exact: true })).toBeVisible();
    await expect(triagePrompt.getByRole('link', { name: 'View Trace' })).toHaveCount(0);

    // The Resolver: no Custom prompt, the Default prompt runs and is shown beside, read-only.
    await actors.getByRole('link', { name: /^Resolver/ }).click();
    await expect(page).toHaveURL(/\/prompts\/resolver$/);
    const runsNow = page.getByRole('region', { name: 'Runs now' });
    await expect(runsNow).toContainText('Default prompt');
    await expect(page.getByText(/No Custom prompt of the Resolver yet/)).toBeVisible();
    const detail = page.getByRole('complementary', { name: 'Prompt' });
    await expect(
      detail.getByRole('heading', { name: 'Default prompt of the Resolver' }),
    ).toBeVisible();
    // The Core instructions are one row, their text behind View; the Default instructions a document.
    await expect(detail.getByText(/Always sent first, never edited\./)).toBeVisible();
    await expect(detail.getByRole('button', { name: 'View core instructions' })).toBeVisible();
    await expect(detail.getByText(/^You are an autonomous AI Software Engineer/)).toBeVisible();
    // A document to read: the detail opens at 45% of the room beside the sidebar (READING_DETAIL).
    const room = page.viewportSize()?.width ?? 0;
    const sidebarWidth = (await sidebar.boundingBox())?.width ?? 0;
    const width = (await detail.boundingBox())?.width ?? 0;
    expect(width / (room - sidebarWidth)).toBeGreaterThan(0.4);

    // Customize default: the prompt is made and opens in the Prompt Studio; back in the
    // Library, chosen with ?prompt=, it is listed with no version yet.
    await detail.getByRole('button', { name: 'Customize default' }).click();
    await expect(page).toHaveURL(/\/prompts\/resolver\/[^/?]+$/);
    await expect(page.getByRole('textbox', { name: 'Text of Resolver prompt' })).toBeVisible();
    const id = promptIdOf(page);
    await page.goto(`/prompts/resolver?prompt=${id}`);
    const row = page.getByRole('listitem', { name: 'Resolver prompt' });
    await expect(row).toContainText(/No version yet · draft changed/);
    await expect(detail.getByRole('button', { name: 'Activate…' })).toBeDisabled();
    await expect(detail.getByText('Save a version first')).toBeVisible();

    // A version saved through the API (the Studio's own is prompt-studio.spec.ts): Activate… offers
    // it, asked first.
    await api.create<PromptVersionRow>(`/prompts/${id}/versions`, { description: 'From e2e' });
    await page.reload();
    await detail.getByRole('button', { name: 'Activate…' }).click();
    await page.getByRole('menuitem', { name: 'Version 1 · From e2e' }).click();
    const activate = page.getByRole('alertdialog', {
      name: 'Activate version 1 of Resolver prompt?',
    });
    await expect(activate).toContainText('instead of the Default prompt');
    await activate.getByRole('button', { name: 'Activate version 1' }).click();
    await expect(runsNow).toContainText('Resolver prompt, version 1');
    await expect(row.getByText('Active')).toBeVisible();
    await expect(actors.getByText('Resolver prompt · v1')).toBeVisible();

    // The prompt that runs is not archived: its menu says why.
    await row.getByRole('button', { name: 'More actions for Resolver prompt' }).click();
    await expect(page.getByRole('menuitem', { name: /^Archive/ })).toBeDisabled();
    await expect(
      page.getByText('Go back to the default or activate another prompt first'),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Back to the default, asked first: none runs, the prompt stays.
    await runsNow.getByRole('button', { name: 'Back to the default' }).click();
    const back = page.getByRole('alertdialog', { name: 'Go back to the Default prompt?' });
    await expect(back).toContainText('Resolver prompt and its versions stay in your library');
    await back.getByRole('button', { name: 'Go back to the default' }).click();
    await expect(runsNow).toContainText('Default prompt');
    await expect(row.getByText('Active')).toHaveCount(0);
    expect(
      (await api.get<PromptLibraryRow>('/prompts')).actors.find(
        (actor) => actor.actorType === 'resolver',
      )?.active,
    ).toBeNull();

    // Archived, asked first: it leaves the Library, which is empty again.
    await row.getByRole('button', { name: 'More actions for Resolver prompt' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    const archive = page.getByRole('alertdialog', { name: 'Archive Resolver prompt?' });
    await archive.getByRole('button', { name: 'Archive' }).click();
    await expect(page).toHaveURL(/\/prompts\/resolver$/);
    await expect(page.getByText(/No Custom prompt of the Resolver yet/)).toBeVisible();
    // The detail leaves the archived prompt for the Default prompt: nothing to activate nor open.
    await expect(
      page.getByRole('heading', { name: 'Default prompt of the Resolver' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open in the Studio' })).toHaveCount(0);
    expect((await api.get<PromptRow>(`/prompts/${id}`)).archived).toBe(true);
  });

  test('Given an actor that does not exist, when its Library is opened, then Page not found', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/prompts/reviewer');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  });

  test('Given sessions that ran a version, a first-version Custom prompt and the Default prompt, when the member opens each, then its details say which, and the version leads to its prompt', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const made = await api.create<PromptRow>('/prompts', {
      actorType: 'resolver',
      name: 'Careful resolver',
      from: { kind: 'default' },
    });
    const version = await api.create<PromptVersionRow>(`/prompts/${made.id}/versions`, {});
    await seedPromptedSession({
      id: 'e2e-prompts-version-session',
      versionId: version.id,
      coreRevision: null,
      instructionsRevision: null,
      firstVersion: false,
    });
    await seedPromptedSession({
      id: 'e2e-prompts-custom-session',
      versionId: null,
      coreRevision: null,
      instructionsRevision: null,
      firstVersion: true,
    });
    await seedPromptedSession({
      id: 'e2e-prompts-default-session',
      versionId: null,
      coreRevision: null,
      instructionsRevision: null,
      firstVersion: false,
    });
    const details = page.getByRole('complementary', { name: 'Session' });
    const promptFact = details.locator('dt', { hasText: 'Prompt' }).locator('+ dd');

    await page.goto('/runs/e2e-prompts-custom-session');
    await expect(promptFact).toHaveText('Custom (first version)');

    await page.goto('/runs/e2e-prompts-default-session');
    await expect(promptFact).toHaveText('Default');

    await page.goto('/runs/e2e-prompts-version-session');
    await expect(promptFact).toHaveText('Careful resolver v1');
    await promptFact.getByRole('link', { name: 'Careful resolver v1' }).click();
    await expect(page).toHaveURL(new RegExp(`/prompts/resolver/${made.id}\\?version=1$`));
    // The Studio opens the version it ran, read-only, over the draft.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Careful resolver');
    await expect(page.getByText(/^Version 1 · saved .* · read-only$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to the draft' })).toBeVisible();
  });
});
