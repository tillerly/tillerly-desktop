import type {
  CreatePromptBlockBody,
  DuplicatePromptBlockBody,
  PromptBlockView,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { EditorView } from '@codemirror/view';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { useParams } from 'react-router';
import type { PageDescriptor } from '@/lib/pages/page';
import { meView } from '@/mocks/fixtures/members';
import {
  activeVersion,
  actorPrompts,
  DRAFT_CHANGED_AT,
  libraryView,
  promptBlock,
  promptSummary,
  promptView,
} from '@/mocks/fixtures/prompts';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes } from '@/test/render';
import { inAWideWindow } from '@/test/window';
import { PROMPT_PAGE } from '../../pages';
import { PROMPT_ROUTE } from '@/lib/pages/paths/prompts';
import { keepSidePanel } from '../side-panel';
import type {
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The Block Library, the Studio's side panel when Add blocks opened it (D170): the blocks read for
// the prompt's actor, searched and filtered, inserted into the draft in each mode, and the member's
// own made, copied and deleted.
//
// Over MSW, the whole Studio: the Resolver's blocks asked and grouped; a search sent, its empty
// state, Clear the search; Every agent and Yours; Testing inserted at the cursor in Markdown, the
// five views then changing no byte; in Split, one Undo taking it out; in Outline after the row
// focused, a row of its own; search, reach and insert by the keyboard alone; New block sent with
// its fields, `BLOCK_RESTATES_THE_CORE` said in the dialog kept open; a name, an actor and a text
// refused before sending; a built-in block's menu offering Duplicate as yours alone, the copy
// opened in Edit; a block of the member's menu with Edit, Duplicate and Delete, Delete confirmed
// and sent; the blocks not read — Try again, the editor still typed in —; a version read — Insert
// disabled.

const CAREFUL = promptSummary('prompt-careful', 'Careful resolver', 3);
const CAREFUL_PATH = `/prompts/resolver/${CAREFUL.id}`;

const TESTING_TEXT = '### Checking your changes\n\n- Run the checks.';
const DRAFT = ['Lead.', '', '## Scope', 'Scope text.', '', '## Output', 'Output text.', ''].join(
  '\n',
);

const ROLE = promptBlock(
  'builtin',
  'Role & objective',
  ['triage', 'resolver', 'planner', 'publisher'],
  '### Role\n\nYou are careful.',
);
const TESTING = promptBlock('builtin', 'Testing', ['resolver'], TESTING_TEXT);
const MINE = promptBlock('custom', 'My checks', ['resolver'], 'Run `make check`.');
const COPY = promptBlock('custom', 'Testing (copy)', ['resolver'], TESTING_TEXT);

// What the panel asked and wrote, request by request.
interface Sent {
  searches: string[];
  created: CreatePromptBlockBody[];
  duplicated: { id: string; body: DuplicatePromptBlockBody }[];
  deleted: string[];
}

// How the API answers a new block: made, or refused for naming a workflow tool.
type CreateAnswer = 'made' | 'restates the core';

const matches = (block: PromptBlockView, q: string, actor: string | null): boolean =>
  (actor === null || block.actors.some((each) => each === actor)) &&
  `${block.name} ${block.description ?? ''}`.toLowerCase().includes(q.toLowerCase());

const careful = (): PromptView => {
  const prompt = promptView('resolver', CAREFUL);
  return {
    id: prompt.id,
    actorType: prompt.actorType,
    name: prompt.name,
    originRevision: prompt.originRevision,
    fromFirstVersion: prompt.fromFirstVersion,
    archived: prompt.archived,
    draft: { text: DRAFT, updatedAt: DRAFT_CHANGED_AT },
    versions: prompt.versions,
  };
};

const answering = (
  blocks: PromptBlockView[] = [ROLE, TESTING, MINE],
  create: CreateAnswer = 'made',
): Sent => {
  const sent: Sent = { searches: [], created: [], duplicated: [], deleted: [] };
  server.use(
    http.get(apiUrl('/prompts'), () =>
      HttpResponse.json(
        libraryView(actorPrompts('resolver', [CAREFUL], activeVersion(CAREFUL, 2))),
      ),
    ),
    http.get(apiUrl('/prompts/:id'), () => HttpResponse.json(careful())),
    // The Version History's draft row reads the newest version, to say whether the draft differs.
    http.get(apiUrl('/prompts/:id/versions/:number'), ({ params }) =>
      HttpResponse.json({
        id: `${CAREFUL.id}-v${String(params.number)}`,
        number: Number(params.number),
        description: null,
        createdAt: DRAFT_CHANGED_AT,
        text: 'Version text.',
      } satisfies PromptVersionView),
    ),
    http.put(apiUrl('/prompts/:id/draft'), () =>
      HttpResponse.json({ updatedAt: '2026-11-25T10:00:05.000Z' }),
    ),
    http.get(apiUrl('/prompt-blocks'), ({ request }) => {
      const search = new URL(request.url).searchParams;
      sent.searches.push(search.toString());
      const q = search.get('q') ?? '';
      return HttpResponse.json(blocks.filter((block) => matches(block, q, search.get('actor'))));
    }),
    http.post(apiUrl('/prompt-blocks'), async ({ request }) => {
      const body = (await request.json()) as CreatePromptBlockBody;
      sent.created.push(body);
      if (create === 'restates the core') {
        return refusal(400, {
          code: 'BLOCK_RESTATES_THE_CORE',
          message:
            'A block never restates the Core instructions: it names the workflow tools `claim_ticket`.',
        });
      }
      return HttpResponse.json(promptBlock('custom', body.name, body.actors, body.text));
    }),
    http.post(apiUrl('/prompt-blocks/:id/duplicate'), async ({ params, request }) => {
      sent.duplicated.push({
        id: String(params.id),
        body: (await request.json()) as DuplicatePromptBlockBody,
      });
      return HttpResponse.json(COPY);
    }),
    http.delete(apiUrl('/prompt-blocks/:id'), ({ params }) => {
      sent.deleted.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
};

const Shown = ({ page }: { page: PageDescriptor }) => page.render(useParams());

// The Studio, with the Block Library the panel the member left open beside the document.
const openStudio = (route = CAREFUL_PATH) => {
  keepSidePanel('blocks');
  return renderRoutes(
    [{ path: PROMPT_ROUTE, element: <Shown page={PROMPT_PAGE} /> }],
    route,
    meView(),
  );
};

const viewBehind = async (name: string): Promise<EditorView> => {
  const content = await screen.findByRole('textbox', { name });
  const view = EditorView.findFromDOM(content);
  if (view === null) {
    throw new Error(`No editor behind ${name}`);
  }
  return view;
};

const draftEditor = () => viewBehind(`Text of ${CAREFUL.name}`);

const panel = () => screen.getByRole('complementary', { name: 'Block library' });

// The panel, once the Studio has read its prompt.
const findPanel = () => screen.findByRole('complementary', { name: 'Block library' });

// A row's ⋯, opened from the keyboard: in jsdom the panels' resize handle takes every pointer press
// (prompts-and-permissions, Gotchas).
const openMenuOf = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  within(panel())
    .getByRole('button', { name: `More actions for ${name}` })
    .focus();
  await user.keyboard('{Enter}');
  return screen.findByRole('menu');
};

const STUDIO_TEST_TIMEOUT = { timeout: 15_000 };

describe('the Block Library', STUDIO_TEST_TIMEOUT, () => {
  // The panel beside the document, as on a window from WIDE_PANES.
  inAWideWindow();

  test('Given a Resolver prompt, when the Studio opens, then the panel asks for the Resolver’s blocks and groups them, the Resolver’s own first: for the Resolver, for every actor, Yours', async () => {
    const sent = answering();
    openStudio();

    const library = await screen.findByRole('complementary', { name: 'Block library' });
    await within(library).findByRole('button', { name: /^Testing/ });

    expect(sent.searches).toContain('actor=resolver');
    const groups = within(library).getAllByRole('region');
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
      'For the Resolver',
      'For every agent',
      'Yours',
    ]);
    within(groups[0]).getByRole('button', { name: 'Insert Testing' });
  });

  test('Given a search, when nothing matches, then the API is asked with it, the panel says so, and Clear the search lists the blocks again', async () => {
    const sent = answering();
    openStudio();
    const user = userEvent.setup();
    await within(await screen.findByRole('complementary', { name: 'Block library' })).findByRole(
      'button',
      { name: /^Testing/ },
    );

    // Focused, then typed: a click's press is the resize handle's in jsdom.
    within(panel()).getByRole('searchbox', { name: 'Search blocks' }).focus();
    await user.keyboard('flaky');

    await within(panel()).findByText(
      'No block matches “flaky”. Clear the search, or create it with New block.',
    );
    expect(sent.searches).toContain('actor=resolver&q=flaky');
    await user.click(within(panel()).getByRole('button', { name: 'Clear the search' }));
    await within(await findPanel()).findByRole('button', { name: /^Testing/ });
  });

  test('Given the filters, when Every agent and then Yours are chosen, then the API is asked for every actor’s blocks and only the member’s show', async () => {
    const sent = answering();
    openStudio();
    const user = userEvent.setup();
    await within(await screen.findByRole('complementary', { name: 'Block library' })).findByRole(
      'button',
      { name: /^Testing/ },
    );

    await user.selectOptions(within(panel()).getByRole('combobox', { name: 'For' }), 'Every agent');
    await waitFor(() => expect(sent.searches).toContain(''));
    await user.click(within(panel()).getByRole('radio', { name: 'Yours' }));

    await waitFor(() =>
      expect(
        within(panel())
          .getAllByRole('region')
          .map((group) => group.getAttribute('aria-label')),
      ).toEqual(['Yours']),
    );
    within(panel()).getByRole('button', { name: 'Insert My checks' });
    expect(within(panel()).queryByRole('button', { name: 'Insert Testing' })).toBeNull();
  });

  test('Given the cursor in Markdown, when Testing is inserted, then its text goes there as its own paragraphs, a screen reader is told where, and switching modes changes no byte of it', async () => {
    answering();
    openStudio();
    const user = userEvent.setup();
    const view = await draftEditor();
    view.dispatch({ selection: { anchor: 'Lead.'.length } });

    await user.click(await within(panel()).findByRole('button', { name: 'Insert Testing' }));

    const expected = `Lead.\n\n${TESTING_TEXT}\n\n## Scope\nScope text.\n\n## Output\nOutput text.\n`;
    expect(view.state.sliceDoc()).toBe(expected);
    // Said to a screen reader, the focus kept in the panel: which block, and where the cursor is
    // now.
    const line = view.state.doc.lineAt(view.state.selection.main.head).number;
    expect(within(panel()).getByRole('status').textContent).toBe(
      `Testing inserted; the cursor is on line ${line}.`,
    );
    for (const mode of ['Outline', 'Preview', 'Split', 'Markdown', 'Edit']) {
      await user.click(screen.getByRole('radio', { name: mode }));
    }
    expect(view.state.sliceDoc()).toBe(expected);
  });

  test('Given Split, when a block is inserted, then it goes at the cursor too, and one undo takes it out whole', async () => {
    answering();
    openStudio(`${CAREFUL_PATH}?mode=split`);
    const user = userEvent.setup();
    const view = await draftEditor();
    view.dispatch({ selection: { anchor: DRAFT.length } });

    await user.click(await within(panel()).findByRole('button', { name: 'Insert My checks' }));
    expect(view.state.sliceDoc()).toBe(`${DRAFT}\nRun \`make check\`.\n`);

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(view.state.sliceDoc()).toBe(DRAFT);
  });

  test('Given a section chosen in Blocks, when Testing is inserted, then it is its own section after it, before the next', async () => {
    answering();
    openStudio(`${CAREFUL_PATH}?mode=outline`);
    const user = userEvent.setup();
    const view = await draftEditor();
    const outline = await screen.findByRole('list', { name: 'Sections of the prompt' });

    within(outline)
      .getByRole('button', { name: /^Scope/ })
      .focus();
    await user.click(await within(panel()).findByRole('button', { name: 'Insert Testing' }));

    expect(view.state.sliceDoc()).toBe(
      `Lead.\n\n## Scope\nScope text.\n\n${TESTING_TEXT}\n\n## Output\nOutput text.\n`,
    );
    await within(outline).findByRole('button', { name: /^Checking your changes/ });
  });

  test('Given the keyboard only, when a block is searched, reached and inserted, then it goes at the cursor', async () => {
    answering();
    openStudio();
    const user = userEvent.setup();
    const view = await draftEditor();
    view.dispatch({ selection: { anchor: DRAFT.length } });
    await within(await findPanel()).findByRole('button', { name: /^Testing/ });

    within(panel()).getByRole('searchbox', { name: 'Search blocks' }).focus();
    await user.keyboard('Testing');
    const insert = await within(panel()).findByRole('button', { name: 'Insert Testing' });
    await waitFor(() =>
      expect(within(panel()).queryByRole('button', { name: /^Role & objective/ })).toBeNull(),
    );
    for (let step = 0; step < 8 && document.activeElement !== insert; step += 1) {
      await user.tab();
    }
    expect(document.activeElement).toBe(insert);
    await user.keyboard('{Enter}');

    expect(view.state.sliceDoc()).toBe(`${DRAFT}\n${TESTING_TEXT}\n`);
  });

  test('Given New block, when it is filled and created, then the API gets its name, description, actors and text; a refusal is said in the dialog, kept open, until a field is edited', async () => {
    const sent = answering([ROLE, TESTING, MINE], 'restates the core');
    openStudio();
    const user = userEvent.setup();
    await within(await findPanel()).findByRole('button', { name: /^Testing/ });

    await user.click(within(panel()).getByRole('button', { name: 'New block' }));
    const dialog = await screen.findByRole('dialog', { name: 'New block' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Claims');
    await user.type(within(dialog).getByRole('textbox', { name: 'Description, optional' }), 'Mine');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Planner' }));
    const text = await viewBehind('Text of the block');
    text.dispatch({ changes: { from: 0, insert: 'Call claim_ticket first.' } });
    await user.click(within(dialog).getByRole('button', { name: 'Create block' }));

    await within(dialog).findByText(
      'A block never restates the Core instructions: it names the workflow tools `claim_ticket`.',
    );
    expect(sent.created).toEqual([
      {
        name: 'Claims',
        description: 'Mine',
        actors: ['resolver', 'planner'],
        text: 'Call claim_ticket first.',
      },
    ]);
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), ' list');
    expect(
      within(dialog).queryByText(
        'A block never restates the Core instructions: it names the workflow tools `claim_ticket`.',
      ),
    ).toBeNull();
  });

  test('Given New block with no name and no actor, when it is created, then the form says what each needs and sends nothing', async () => {
    const sent = answering();
    openStudio();
    const user = userEvent.setup();
    await within(await findPanel()).findByRole('button', { name: /^Testing/ });

    await user.click(within(panel()).getByRole('button', { name: 'New block' }));
    const dialog = await screen.findByRole('dialog', { name: 'New block' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Resolver' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create block' }));

    within(dialog).getByText('A name of 1 to 80 characters.');
    within(dialog).getByText('Choose at least one agent.');
    within(dialog).getByText('Write the block’s text.');
    expect(sent.created).toEqual([]);
  });

  test('Given a built-in block, when its ⋯ opens, then it offers Duplicate as yours alone; chosen, the copy is made and opens in Edit', async () => {
    const sent = answering();
    openStudio();
    const user = userEvent.setup();
    await within(await findPanel()).findByRole('button', { name: /^Testing/ });

    const menu = await openMenuOf(user, 'Testing');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Duplicate as yours']);
    await user.click(within(menu).getByRole('menuitem', { name: 'Duplicate as yours' }));

    await screen.findByRole('dialog', { name: 'Edit Testing (copy)' });
    expect(sent.duplicated).toEqual([{ id: 'testing', body: { origin: 'builtin' } }]);
  });

  test('Given a block of the member’s, when Delete is chosen and confirmed, then it is deleted; its ⋯ offers Edit, Duplicate and Delete', async () => {
    const sent = answering();
    openStudio();
    const user = userEvent.setup();
    await within(await findPanel()).findByRole('button', { name: /^My checks/ });

    const menu = await openMenuOf(user, 'My checks');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Edit', 'Duplicate', 'Delete']);
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete the block My checks?' });
    within(confirm).getByText('Prompts that inserted it keep their text.');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(sent.deleted).toEqual([MINE.id]));
  });

  test('Given the blocks cannot be read, when the Studio opens, then the panel says so with Try again, and the editor is still typed in', async () => {
    answering();
    server.use(
      http.get(apiUrl('/prompt-blocks'), () =>
        refusal(500, { code: 'INTERNAL_ERROR', message: 'The blocks could not be read.' }),
      ),
    );
    openStudio();

    await within(await findPanel()).findByText(
      'The blocks could not be read. Your text is not affected.',
    );
    within(panel()).getByRole('button', { name: 'Try again' });
    expect((await draftEditor()).state.readOnly).toBe(false);
  });

  test('Given a version read, when the panel is shown, then no block can be inserted', async () => {
    answering();
    server.use(
      http.get(apiUrl('/prompts/:id/versions/:number'), () =>
        HttpResponse.json({
          id: `${CAREFUL.id}-v2`,
          number: 2,
          description: null,
          createdAt: DRAFT_CHANGED_AT,
          text: 'Version two.',
        }),
      ),
    );
    openStudio(`${CAREFUL_PATH}?version=2`);

    const insert = await within(await findPanel()).findByRole('button', {
      name: 'Insert Testing',
    });
    expect((insert as HTMLButtonElement).disabled).toBe(true);
  });
});
