import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { startWithNoResolverPrompt } from './support/prompts';
import { signIn, StackApi } from './support/stack-api';
import type {
  PromptBlockRow,
  PromptLibraryRow,
  PromptRow,
  PromptVersionRow,
} from './support/support.interface';

// The Prompt Studio in the browser on the real API: a Resolver prompt made from the default and
// opened, a section typed and saved two seconds later byte for byte, Outline listing it, Split and
// Markdown changing nothing, the Effective prompt's three layers, Save version 1 and Activate v1,
// the trail back to the Library marking it; the draft saved from another tab first, the next change
// Changed elsewhere with nothing overwritten; the Version History — rows, a version read, compared
// with the draft side by side and unified, restored and asked first, activated —; the Block Library
// — the built-in Testing duplicated, searched and inserted, a block made, inserted, changed and
// deleted, the draft keeping the text it took —; each panel opened by its button, the header's
// action on a version, a quote written from the slash menu; and a section opened and moved in the Outline
// of a draft with Windows line breaks, each kept, the section open still the one open.
//
// Versions 1 to 3 saved: v1 restored, version 4 and the draft hold v1's text, v2 and v3 unchanged
// in the API; v2 activated from the history: "Active · v2" and the Library's active version. The
// built-in Testing duplicated as yours (opened in Edit), inserted at the end of the text, the draft
// exactly the opened text and the block's, a row of its own in Blocks, saved as version 1 holding
// it.
//
// The draft is saved two seconds after the last change (DRAFT_AUTOSAVE_MS): a save waited for has
// had that and the API's answer.
const AFTER_AUTOSAVE = { timeout: 8_000 };

// What the member types at the end of the text: a section of their own, naming a placeholder.
const TYPED = '\n\n## Testing\n\nRun the tests of {{repoName}} before you push.\n';

// A Resolver prompt made from the default in its Library, which opens it in the Studio.
const createInStudio = async (page: Page): Promise<string> => {
  await page.goto('/prompts/resolver');
  await page.getByRole('button', { name: 'Customize default' }).first().click();
  await expect(page.getByRole('textbox', { name: 'Text of Resolver prompt' })).toBeVisible();
  return new URL(page.url()).pathname.split('/').at(-1) ?? '';
};

// Typed at the end of the text, as the member would: the cursor sent to the end, then the keys, one
// by one, Enter for each line break. Not `insertText`: one input event holding line breaks is no key a
// person presses, and on the empty last line Chromium hands the editor one line break fewer.
// How long the slash menu takes, once shown, to take a key: CodeMirror's autocompletion refuses Enter and
// the arrows for its `interactionDelay` (75 ms) after it opens, and Enter then breaks the line instead.
// Nothing on the page says when that ends, so the test waits a little longer; a click takes the
// option at once.
const SLASH_MENU_READY_MS = 150;

const typeAtEnd = async (page: Page, typed: string): Promise<void> => {
  const text = page.getByRole('textbox', { name: 'Text of Resolver prompt' });
  await text.click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(typed);
};

// The draft's state, in the header: a glyph and a word.
const draftState = (page: Page) => page.locator('[data-save-state]');

// Three versions of a prompt, each a text of its own, saved as the Studio saves them: the draft, then
// the version made of it.
const VERSION_TEXTS = [
  'Version one: resolve with care.',
  'Version two: resolve with care, and test first.',
  'Version three: resolve fast.',
];

const saveVersions = async (api: StackApi, id: string): Promise<void> => {
  for (const text of VERSION_TEXTS) {
    const { draft } = await api.get<PromptRow>(`/prompts/${id}`);
    await api.write('PUT', `/prompts/${id}/draft`, { text, expectedUpdatedAt: draft.updatedAt });
    await api.write('POST', `/prompts/${id}/versions`, {});
  }
};

const versionText = async (api: StackApi, id: string, number: number): Promise<string> =>
  (await api.get<PromptVersionRow>(`/prompts/${id}/versions/${number}`)).text ?? '';

// The Version History, the panel History opens beside the document.
const historyOf = (page: Page) => page.getByRole('complementary', { name: 'Versions' });

// The Block Library, the panel Add blocks opens beside the document.
const libraryOf = (page: Page) => page.getByRole('complementary', { name: 'Block library' });

// The Studio opens on the document alone; History opens the Version History beside it.
const openHistory = async (page: Page): Promise<void> => {
  await expect(historyOf(page)).toBeHidden();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(historyOf(page)).toBeVisible();
};

// Add blocks opens the Block Library beside the document.
const openLibrary = async (page: Page): Promise<void> => {
  await expect(libraryOf(page)).toBeHidden();
  await page.getByRole('button', { name: 'Add blocks' }).click();
  await expect(libraryOf(page)).toBeVisible();
};

// The name of the copy a duplicate of the built-in Testing block gets.
const TESTING_COPY = 'Testing (copy)';

// The stack's database outlives a run: the copies of Testing an earlier run left are deleted first.
const deleteTestingCopies = async (api: StackApi): Promise<void> => {
  const copies = (
    await api.get<PromptBlockRow[]>(`/prompt-blocks?q=${encodeURIComponent(TESTING_COPY)}`)
  ).filter((block) => block.origin === 'custom');
  await Promise.all(copies.map((block) => api.write('DELETE', `/prompt-blocks/${block.id}`)));
};

// A block's Insert in the panel, by its exact name: `Insert Testing` is no `Insert Testing (copy)`.
const insertButtonOf = (page: Page, name: string) =>
  libraryOf(page).getByRole('button', { name: `Insert ${name}`, exact: true });

// A block searched in the panel, until its row is the one shown.
const searchBlocks = async (page: Page, search: string, name: string): Promise<void> => {
  await libraryOf(page).getByRole('searchbox', { name: 'Search blocks' }).fill(search);
  await expect(insertButtonOf(page, name)).toBeVisible();
};

// A block's ⋯ in the panel, then one of its items.
const fromBlockMenuOf = async (page: Page, block: string, item: string): Promise<void> => {
  await libraryOf(page)
    .getByRole('button', { name: `More actions for ${block}` })
    .click();
  await page.getByRole('menuitem', { name: item }).click();
};

// A row's ⋯, then one of its items.
const fromMenuOf = async (page: Page, row: string, item: string): Promise<void> => {
  await historyOf(page)
    .getByRole('button', { name: `More actions for ${row}` })
    .click();
  await page.getByRole('menuitem', { name: item }).click();
};

// The Prompt Studio (design/dashboard/07-PROMPTS.md §2): one Markdown text, five views of it (D170),
// its draft saved by itself, a version saved and activated from its header.
test.describe('Prompts: the Prompt Studio', () => {
  test('Given a Resolver prompt made from the default, when the member types, reads it in the Outline and as the Effective prompt, saves a version and activates it, then the API has each and the Library marks it', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);
    const opened = (await api.get<PromptRow>(`/prompts/${id}`)).draft.text;

    // Typed, then saved two seconds later: the draft is the text as typed, byte for byte.
    await typeAtEnd(page, TYPED);
    await expect(draftState(page)).toHaveText('Unsaved changes');
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
    expect((await api.get<PromptRow>(`/prompts/${id}`)).draft.text).toBe(`${opened}${TYPED}`);

    // Outline: the section typed is a row of the outline; switching modes changes no byte.
    await page.getByRole('radio', { name: 'Outline' }).click();
    const outline = page.getByRole('list', { name: 'Sections of the prompt' });
    await expect(outline.getByRole('button', { name: /^Testing 3 lines/ })).toBeVisible();
    await page.getByRole('radio', { name: 'Split' }).click();
    await page.getByRole('radio', { name: 'Markdown' }).click();
    await expect(draftState(page)).toHaveText('Draft saved');

    // Preview › Effective prompt: the Core instructions — one row, their text behind View (D170) —,
    // ## Instructions with the draft, the Policy.
    await page.getByRole('radio', { name: 'Preview' }).click();
    await page.getByRole('radio', { name: 'Effective prompt' }).click();
    const core = page.getByRole('region', { name: 'Core instructions' });
    await core.getByRole('button', { name: 'View core instructions' }).click();
    await expect(core.getByRole('button', { name: 'Hide core instructions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '## Instructions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Testing', level: 2 })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Your Policy note for the Resolver' }),
    ).toBeVisible();
    await expect(page.getByText('the repository’s name, in every session').first()).toBeVisible();

    // Save version, with a description: version 1 of what was typed.
    await page.getByRole('button', { name: 'Save version' }).click();
    const save = page.getByRole('dialog', { name: 'Save the draft as version 1' });
    await save.getByRole('textbox', { name: 'Description, optional' }).fill('A testing section');
    await save.getByRole('button', { name: 'Save version 1' }).click();
    // The dialog closes still naming version 1, never the next one the prompt read again would give
    // (the proof of the instant between is StudioPage.test.tsx's, which holds the library's answer).
    await expect(page.getByRole('dialog', { name: 'Save the draft as version 2' })).toHaveCount(0);
    await expect(save).toBeHidden();
    await expect(page.getByText('Version 1 saved')).toBeVisible();
    const saved = await api.get<PromptRow>(`/prompts/${id}`);
    expect(saved.versions.map((version) => [version.number, version.description])).toEqual([
      [1, 'A testing section'],
    ]);

    // Activate v1, asked first: the Resolver's sessions run it.
    await expect(page.getByText('Not active')).toBeVisible();
    await page.getByRole('button', { name: 'Activate v1' }).click();
    const activate = page.getByRole('alertdialog', {
      name: 'Activate version 1 of Resolver prompt?',
    });
    await activate.getByRole('button', { name: 'Activate version 1' }).click();
    await expect(page.getByText('Active · v1')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activate v1' })).toHaveCount(0);
    const resolver = (await api.get<PromptLibraryRow>('/prompts')).actors.find(
      (actor) => actor.actorType === 'resolver',
    );
    expect(resolver?.active?.number).toBe(1);

    // The trail leads back to the Library, which marks it.
    await page.getByRole('heading', { level: 1 }).getByRole('link', { name: 'Resolver' }).click();
    await expect(page).toHaveURL(new RegExp(`/prompts/resolver\\?prompt=${id}$`));
    await expect(
      page.getByRole('listitem', { name: 'Resolver prompt' }).getByText('Active'),
    ).toBeVisible();
  });

  test('Given the Studio, when the member opens Placeholders, then each name and its meaning read whole on a line of their own, the one chosen is written at the cursor, and the editor marks it by its meaning, an unknown one apart', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);

    await typeAtEnd(page, '\n\nThe repository: ');
    await page.getByRole('button', { name: 'Placeholders' }).click();
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem').first()).toBeVisible();
    // Wider than its trigger: no line of an item is cut, none wraps.
    const cut = await menu.getByRole('menuitem').evaluateAll((items) =>
      items.flatMap((item) =>
        Array.from(item.children)
          .filter((line) => {
            const box = line.getBoundingClientRect();
            const height = parseFloat(getComputedStyle(line).lineHeight);
            return line.scrollWidth > line.clientWidth || box.height > height * 1.5;
          })
          .map((line) => line.textContent),
      ),
    );
    expect(cut).toEqual([]);

    await menu.getByRole('menuitem', { name: /^\{\{repoName\}\}/ }).click();
    await expect(menu).toBeHidden();
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
    const { draft } = await api.get<PromptRow>(`/prompts/${id}`);
    expect(draft.text.endsWith('\n\nThe repository: {{repoName}}')).toBe(true);

    // The marks of the editor of @tillerly/ui (D178), by the Studio's words: the one the Resolver
    // fills with its meaning, the one only the Planner fills apart, saying so.
    await typeAtEnd(page, ' for {{planTitle}}');
    const repoName = page.locator('.cm-placeholder[data-placeholder="repoName"]').last();
    await expect(repoName).toHaveAttribute('title', 'the repository’s name, in every session');
    await expect(repoName).not.toHaveClass(/cm-placeholder-unknown/);
    const planTitle = page.locator('.cm-placeholder[data-placeholder="planTitle"]');
    await expect(planTitle).toHaveClass(/cm-placeholder-unknown/);
    await expect(planTitle).toHaveAttribute('title', 'Not filled for the Resolver');
  });

  test('Given a draft with Windows line breaks, when the member opens a section in the Outline, moves it up and inserts another above it, then it stays the one open, and the draft holds the sections whole, in their new order, every line break kept', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);
    const section = (title: string) => `## ${title}\r\n\r\nOf ${title}.\r\n\r\n`;
    const { draft } = await api.get<PromptRow>(`/prompts/${id}`);
    await api.write('PUT', `/prompts/${id}/draft`, {
      text: ['Lead.\r\n\r\n', section('One'), section('Two'), section('Three')].join(''),
      expectedUpdatedAt: draft.updatedAt,
    });
    await page.reload();
    await expect(page.getByText('Windows line breaks are kept')).toBeVisible();

    await page.getByRole('radio', { name: 'Outline' }).click();
    const outline = page.getByRole('list', { name: 'Sections of the prompt' });
    const open = outline.getByRole('button', { expanded: true });
    await outline.getByRole('button', { name: 'Show the text of Three' }).click();
    await expect(outline.getByText('Of Three.')).toBeVisible();
    await page.getByRole('button', { name: 'Move Three up' }).click();

    // It stays open where it moved to, and the one it passed stays folded.
    await expect(outline.getByText('Of Three.')).toBeVisible();
    await expect(open).toHaveCount(1);
    await expect(open).toHaveAccessibleName('Show the text of Three');

    await expect
      .poll(async () => (await api.get<PromptRow>(`/prompts/${id}`)).draft.text, AFTER_AUTOSAVE)
      .toBe(['Lead.\r\n\r\n', section('One'), section('Three'), section('Two')].join(''));
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);

    // A section inserted above it moves it down: open all the same.
    await outline.getByRole('button', { name: 'Insert here' }).first().click();
    await expect(
      outline.getByRole('button', { name: 'Show the text of New section' }),
    ).toBeVisible();
    await expect(outline.getByText('Of Three.')).toBeVisible();
    await expect(open).toHaveCount(1);
    await expect(open).toHaveAccessibleName('Show the text of Three');
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
  });

  test('Given the keys, when the member writes a quote from the slash menu, moves a section up with ⌥↑ and resizes the Block Library by its handle, then the draft holds each, and the handle is out of the tab order while the panel is closed', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);

    // The slash menu: / at the start of a line, the format typed, Enter.
    await typeAtEnd(page, '\n/quo');
    await expect(page.getByRole('option', { name: 'Quote' })).toBeVisible();
    await page.waitForTimeout(SLASH_MENU_READY_MS);
    await page.keyboard.press('Enter');
    await page.keyboard.type('Read twice.');

    // A section reached by the editor's search, then moved above the one before it.
    await page.keyboard.press('ControlOrMeta+f');
    await page.keyboard.type('### Checking your changes');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Alt+ArrowUp');
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
    const { text } = (await api.get<PromptRow>(`/prompts/${id}`)).draft;
    expect(text).toContain('\n> Read twice.');
    // Both sections kept, the one moved now first.
    const checking = text.indexOf('### Checking your changes');
    const evaluating = text.indexOf('### Evaluating a review comment');
    expect(checking).toBeGreaterThanOrEqual(0);
    expect(evaluating).toBeGreaterThan(checking);

    // The handle: out of the tab order while no panel is open; with one, the arrows resize it.
    const handle = page.getByRole('separator');
    await expect(handle).toHaveAttribute('aria-disabled', 'true');
    expect(await handle.evaluate((element) => (element as HTMLElement).tabIndex)).toBe(-1);
    await page.getByRole('button', { name: 'Add blocks' }).focus();
    await page.keyboard.press('Enter');
    const library = libraryOf(page);
    await expect(library).toBeVisible();
    const before = (await library.boundingBox())?.width ?? 0;
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect
      .poll(async () => (await library.boundingBox())?.width ?? 0)
      .toBeGreaterThan(before);
  });

  test('Given a narrow window, when the member opens the Block Library and inserts a block from it, then it is a sheet over the document, the block goes into the draft, Esc closes it, and a comparison opens in one column', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    await deleteTestingCopies(api);
    const id = await createInStudio(page);
    const opened = (await api.get<PromptRow>(`/prompts/${id}`)).draft.text;
    const text = page.getByRole('textbox', { name: 'Text of Resolver prompt' });
    await text.click();
    await page.keyboard.press('ControlOrMeta+End');

    // Under 1,100 px the panel is a sheet over the document, named for a screen reader.
    await page.getByRole('button', { name: 'Add blocks' }).click();
    const sheet = page.getByRole('dialog', { name: 'Block library' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('searchbox', { name: 'Search blocks' }).fill('Testing');
    await sheet.getByRole('button', { name: 'Insert Testing', exact: true }).click();
    await expect(sheet.getByRole('status')).toHaveText(
      /^Testing inserted; the cursor is on line \d+\.$/,
    );
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    // What the draft gained after the text it opened with: the Testing block, at the end.
    await expect
      .poll(
        async () => (await api.get<PromptRow>(`/prompts/${id}`)).draft.text.slice(opened.length),
        AFTER_AUTOSAVE,
      )
      .toContain('### Checking your changes');

    // A comparison opens in one column: two would each be too narrow to read.
    await saveVersions(api, id);
    await page.goto(`/prompts/resolver/${id}?compare=1..2`);
    await expect(page.getByRole('radio', { name: 'Unified', checked: true })).toBeVisible();
  });

  test('Given the draft saved from another tab, when the member’s next change is saved, then it says Changed elsewhere, overwrites nothing, and Load the saved draft shows the other tab’s text', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);

    // Another tab saves first, from what it read.
    const read = (await api.get<PromptRow>(`/prompts/${id}`)).draft;
    await api.write('PUT', `/prompts/${id}/draft`, {
      text: 'From the other tab.',
      expectedUpdatedAt: read.updatedAt,
    });

    await typeAtEnd(page, '\nMine.');
    await expect(page.getByText('This draft was changed in another tab or window')).toBeVisible(
      AFTER_AUTOSAVE,
    );
    await expect(draftState(page)).toHaveText('Changed elsewhere');
    expect((await api.get<PromptRow>(`/prompts/${id}`)).draft.text).toBe('From the other tab.');

    await page.getByRole('button', { name: 'Load the saved draft' }).click();
    await expect(page.getByRole('textbox', { name: 'Text of Resolver prompt' })).toHaveText(
      'From the other tab.',
    );
    await expect(draftState(page)).toHaveText('Draft saved');
  });

  // The Version History — a version read, two texts compared, a version restored and another
  // activated from it.
  test('Given versions 1 to 3, when the member reads v2, compares it with the draft, restores v1 and activates v2 from the history, then v4 holds v1’s text, v2 and v3 are unchanged, and v2 runs', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);
    await saveVersions(api, id);
    await page.reload();

    // The history: the draft, v3 to v1, the Default instructions it started from, the current ones.
    await openHistory(page);
    const history = historyOf(page);
    for (const row of [
      'Draft',
      'Version 3',
      'Version 2',
      'Version 1',
      'Default instructions it started from',
      'Current Default instructions',
    ]) {
      await expect(history.getByRole('button', { name: new RegExp(`^${row}`) })).toBeVisible();
    }

    // v2 read: read-only under its band; Back to the draft gives the draft back.
    await history.getByRole('button', { name: /^Version 2/ }).click();
    await expect(page.getByText(/^Version 2 · saved .* · read-only$/)).toBeVisible();
    await expect(page.getByText(VERSION_TEXTS[1])).toBeVisible();
    // The header's one primary action follows what is shown: Activate on a version that does not run.
    await expect(page.getByRole('button', { name: 'Activate version 2' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save version' })).toBeHidden();
    await page.getByRole('button', { name: 'Back to the draft' }).click();
    await expect(page.getByRole('button', { name: 'Save version' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Text of Resolver prompt' })).toHaveText(
      VERSION_TEXTS[2],
    );

    // v2 compared with the draft (v3's text): one change, side by side; Close goes back.
    await fromMenuOf(page, 'Version 2', 'Compare with the draft');
    await expect(page).toHaveURL(/compare=2\.\.draft/);
    await expect(page.getByText('1 change', { exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'Unified' }).click();
    await expect(page.getByText('1 change', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page).not.toHaveURL(/compare=/);

    // v1 restored, asked first: version 4 holds its text, so does the draft; v2 and v3 stay.
    await fromMenuOf(page, 'Version 1', 'Restore as version 4');
    const restore = page.getByRole('alertdialog', { name: 'Restore version 1 as version 4?' });
    await expect(restore.getByText(/Versions 2 and 3 stay as they are\./)).toBeVisible();
    await restore.getByRole('button', { name: 'Restore as version 4' }).click();
    await expect(page.getByText('Version 4 restored from version 1')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Text of Resolver prompt' })).toHaveText(
      VERSION_TEXTS[0],
    );
    await expect(history.getByRole('button', { name: /^Version 4/ })).toBeVisible();
    const restored = await api.get<PromptRow>(`/prompts/${id}`);
    expect(restored.versions.map((version) => version.number)).toEqual([1, 2, 3, 4]);
    expect(restored.draft.text).toBe(VERSION_TEXTS[0]);
    expect(await versionText(api, id, 4)).toBe(VERSION_TEXTS[0]);
    expect(await versionText(api, id, 2)).toBe(VERSION_TEXTS[1]);
    expect(await versionText(api, id, 3)).toBe(VERSION_TEXTS[2]);
    await expect(draftState(page)).toHaveText('Draft saved');

    // v2 activated from the history, asked first: the Studio and the Library say v2 runs.
    await fromMenuOf(page, 'Version 2', 'Activate');
    await page
      .getByRole('alertdialog', { name: 'Activate version 2 of Resolver prompt?' })
      .getByRole('button', { name: 'Activate version 2' })
      .click();
    await expect(page.getByText('Active · v2')).toBeVisible();
    await expect(
      history.getByRole('button', { name: /^Version 2/ }).getByText('Active'),
    ).toBeVisible();
    const resolver = (await api.get<PromptLibraryRow>('/prompts')).actors.find(
      (actor) => actor.actorType === 'resolver',
    );
    expect(resolver?.active?.number).toBe(2);
  });

  // The Block Library — a built-in block inserted at the cursor, then kept in a version.
  test('Given a Resolver prompt, when the member searches the Block Library, inserts the built-in Testing block at the end of the text and saves a version, then the draft and the version hold the block’s text as written, with no marker', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);
    const opened = (await api.get<PromptRow>(`/prompts/${id}`)).draft.text;
    const testing = (await api.get<PromptBlockRow[]>('/prompt-blocks?actor=resolver')).find(
      (block) => block.id === 'testing',
    );
    expect(testing?.origin).toBe('builtin');

    // The panel opens on the Resolver's blocks, grouped; a built-in one offers only its copy.
    await openLibrary(page);
    const library = libraryOf(page);
    await expect(library.getByRole('region', { name: 'For every agent' })).toBeVisible();
    await expect(library.getByRole('region', { name: 'For the Resolver' })).toBeVisible();
    await fromBlockMenuOf(page, 'Testing', 'Duplicate as yours');
    await expect(page.getByRole('dialog', { name: `Edit ${TESTING_COPY}` })).toBeVisible();
    await page.keyboard.press('Escape');
    await deleteTestingCopies(api);

    // The cursor at the end of the text; Testing searched, then inserted there.
    const text = page.getByRole('textbox', { name: 'Text of Resolver prompt' });
    await text.click();
    await page.keyboard.press('ControlOrMeta+End');
    await searchBlocks(page, 'testing', 'Testing');
    await insertButtonOf(page, 'Testing').click();
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
    const draft = (await api.get<PromptRow>(`/prompts/${id}`)).draft.text;
    expect(draft.startsWith(opened)).toBe(true);
    expect(draft.slice(opened.length).trim()).toBe(testing?.text.trim());

    // Blocks shows it as a section of its own — the Default instructions have one of that heading
    // already, so two rows —; the modes change no byte.
    await page.getByRole('radio', { name: 'Outline' }).click();
    await expect(
      page
        .getByRole('list', { name: 'Sections of the prompt' })
        .getByRole('button', { name: /^Checking your changes/ }),
    ).toHaveCount(2);
    await page.getByRole('radio', { name: 'Markdown' }).click();
    await expect(draftState(page)).toHaveText('Draft saved');

    // Saved as version 1: its text is the draft's, the block's copy in it.
    await page.getByRole('button', { name: 'Save version' }).click();
    await page
      .getByRole('dialog', { name: 'Save the draft as version 1' })
      .getByRole('button', { name: 'Save version 1' })
      .click();
    await expect(page.getByText('Version 1 saved')).toBeVisible();
    expect(await versionText(api, id, 1)).toBe(draft);
  });

  // The member's own blocks — made in the panel, inserted, changed and deleted; the prompt keeps
  // the copy it took.
  test('Given the Block Library, when the member creates a block, inserts it, changes it and deletes it, then the panel lists it under Yours meanwhile and the draft keeps the text it took', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await startWithNoResolverPrompt(api);
    const id = await createInStudio(page);
    const name = `Checks ${Date.now()}`;

    // Edit, the default view: a slash at the start of a line offers what Markdown writes.
    await typeAtEnd(page, '\n/quo');
    await page.getByRole('option', { name: 'Quote' }).click();
    await page.keyboard.insertText('Never skip a failing test.');
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
    expect((await api.get<PromptRow>(`/prompts/${id}`)).draft.text).toContain(
      '\n> Never skip a failing test.',
    );
    await openLibrary(page);
    const library = libraryOf(page);

    // New block: its name and text; the Resolver checked, as the prompt's actor.
    await library.getByRole('button', { name: 'New block' }).click();
    const create = page.getByRole('dialog', { name: 'New block' });
    await create.getByRole('textbox', { name: 'Name' }).fill(name);
    await expect(create.getByRole('checkbox', { name: 'Resolver' })).toBeChecked();
    await create.getByRole('textbox', { name: 'Text of the block' }).click();
    await page.keyboard.insertText('Run `make check` before you push.');
    await create.getByRole('button', { name: 'Create block' }).click();
    await expect(create).toHaveCount(0);

    // Found by its search under Yours, with Edit, Duplicate and Delete; inserted at the cursor.
    await searchBlocks(page, name, name);
    await expect(library.getByRole('region', { name: 'Yours' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Text of Resolver prompt' }).click();
    await page.keyboard.press('ControlOrMeta+End');
    await insertButtonOf(page, name).click();
    await expect(draftState(page)).toHaveText('Draft saved', AFTER_AUTOSAVE);
    const draft = (await api.get<PromptRow>(`/prompts/${id}`)).draft.text;
    expect(draft).toContain('Run `make check` before you push.');

    // The block changed: the draft keeps the text it took.
    await fromBlockMenuOf(page, name, 'Edit');
    const edit = page.getByRole('dialog', { name: `Edit ${name}` });
    await edit.getByRole('textbox', { name: 'Text of the block' }).click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.insertText(' Always.');
    await edit.getByRole('button', { name: 'Save block' }).click();
    await expect(edit).toHaveCount(0);
    const changed = (
      await api.get<PromptBlockRow[]>(`/prompt-blocks?q=${encodeURIComponent(name)}`)
    ).map((block) => block.text);
    expect(changed).toEqual(['Run `make check` before you push. Always.']);
    expect((await api.get<PromptRow>(`/prompts/${id}`)).draft.text).toBe(draft);

    // Deleted, asked first: gone from the panel, the draft untouched.
    await fromBlockMenuOf(page, name, 'Delete');
    const confirm = page.getByRole('alertdialog', { name: `Delete the block ${name}?` });
    await expect(confirm.getByText('Prompts that inserted it keep their text.')).toBeVisible();
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(
      library.getByText(
        `No block matches “${name}”. Clear the search, or create it with New block.`,
      ),
    ).toBeVisible();
    expect(await api.get<PromptBlockRow[]>(`/prompt-blocks?q=${encodeURIComponent(name)}`)).toEqual(
      [],
    );
    expect((await api.get<PromptRow>(`/prompts/${id}`)).draft.text).toBe(draft);
  });
});
