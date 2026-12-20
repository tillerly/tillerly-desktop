import type { BuiltinPromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { EditorView } from '@codemirror/view';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { superAdminView } from '@/mocks/fixtures/members';
import { roleBlock, scopeBlock, testingBlock } from '@/mocks/fixtures/platform';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { PromptBlocksPage } from './PromptBlocksPage';

// The built-in prompt blocks of the control panel, through the DOM with MSW typed by the contract:
// the blocks in their order, the moves disabled at the edges; none, and the API's refusal; New
// block sent with no position, or each field refused, and the API's refusals said in the dialog;
// the placeholders marked unknown following the actors checked; Edit sending every field but the id
// and the position; Move up, one write per position, and a move refused; Delete asked first.
const BLOCKS = '/platform/prompt-blocks';

const ALL = [roleBlock, testingBlock, scopeBlock];

// The page and the app's toasts, which say a write done.
const openPage = () =>
  renderPage(
    <>
      <PromptBlocksPage />
      <Toaster />
    </>,
    { route: '/prompt-blocks', me: superAdminView },
  );

const rowOf = async (name: string): Promise<HTMLElement> =>
  (await screen.findByRole('cell', { name })).closest('tr') as HTMLElement;

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

// The block's text in its dialog: CodeMirror's view behind its text box.
const editorIn = (dialog: HTMLElement): EditorView => {
  const view = EditorView.findFromDOM(within(dialog).getByRole('textbox', { name: 'Text' }));
  if (view === null) {
    throw new Error('No editor behind the text box');
  }
  return view;
};

// What a super admin typing the whole text does to it: one change, as the keyboard makes it.
const typeText = (view: EditorView, typed: string) =>
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: typed },
    userEvent: 'input.type',
  });

// The placeholders the editor marks unknown for the actors checked.
const unknownMarksIn = (dialog: HTMLElement): (string | null)[] =>
  Array.from(dialog.querySelectorAll('.cm-placeholder-unknown'), (mark) =>
    mark.getAttribute('data-placeholder'),
  );

// The list the API answers, changed by the writes a test lets through.
const listedFrom = (start: BuiltinPromptBlockView[]) => {
  const state = { listed: start };
  server.use(http.get(apiUrl(BLOCKS), () => HttpResponse.json(state.listed)));
  return state;
};

const NEW_BLOCK: BuiltinPromptBlockView = {
  id: 'flaky-tests',
  name: 'Flaky tests',
  description: 'Run a failing test three times before blaming the change.',
  actors: ['resolver'],
  text: '## Flaky tests\n\nRun it again in {{repoName}}.',
  position: 3,
  updatedAt: '2026-11-26T10:00:00.000Z',
};

describe('The built-in prompt blocks of the control panel (/admin/prompt-blocks)', () => {
  test('Given built-in blocks, when the page opens, then each is listed in its order with its id, its actors and its description, the moves disabled at the edges', async () => {
    server.use(get(BLOCKS, ALL));
    openPage();

    const role = await rowOf('Role and objective');
    expect(cellsOf(role).slice(0, 4)).toEqual([
      'Role and objective',
      'role-and-objective',
      'Every agent',
      'What Role and objective asks of the agent.',
    ]);
    expect(cellsOf(await rowOf('Testing')).slice(0, 3)).toEqual(['Testing', 'testing', 'Resolver']);
    expect(cellsOf(await rowOf('Scope')).slice(0, 3)).toEqual([
      'Scope',
      'scope',
      'Triage, Planner',
    ]);
    const names = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0]?.textContent);
    expect(names).toEqual(['Role and objective', 'Testing', 'Scope']);
    expect(
      screen.getByRole('button', { name: 'Move Role and objective up' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Move Scope down' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Move Testing up' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  test('Given no built-in block, when the page opens, then it says so and offers New block', async () => {
    server.use(get(BLOCKS, []));
    openPage();

    expect(
      await screen.findByText(
        "No built-in blocks yet. Members' Prompt Studios offer none until you create the first.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New block' })).toBeTruthy();
  });

  test('Given a caller who is no super admin, when the blocks are read, then the API’s refusal is said', async () => {
    server.use(
      http.get(apiUrl(BLOCKS), () =>
        refusal(403, {
          code: 'NOT_A_SUPER_ADMIN',
          message: 'Only a super admin opens the control panel.',
        }),
      ),
    );
    openPage();

    expect(await screen.findByText('Only a super admin opens the control panel.')).toBeTruthy();
  });

  test('Given New block, when its fields and its text are given, then it is sent with no position, the dialog closes and the list is read again with it last', async () => {
    const user = userEvent.setup();
    const state = listedFrom([roleBlock]);
    let sent: unknown = null;
    server.use(
      http.post(apiUrl(BLOCKS), async ({ request }) => {
        sent = await request.json();
        state.listed = [roleBlock, NEW_BLOCK];
        return HttpResponse.json(NEW_BLOCK);
      }),
    );
    openPage();

    await rowOf('Role and objective');
    await user.click(screen.getByRole('button', { name: 'New block' }));
    const dialog = await screen.findByRole('dialog', { name: 'New block' });
    await user.type(within(dialog).getByLabelText('Id'), 'flaky-tests');
    await user.type(within(dialog).getByLabelText('Name'), 'Flaky tests');
    await user.type(
      within(dialog).getByLabelText('Description'),
      'Run a failing test three times before blaming the change.',
    );
    await user.click(within(dialog).getByRole('checkbox', { name: 'Resolver' }));
    typeText(editorIn(dialog), NEW_BLOCK.text);
    await user.click(within(dialog).getByRole('button', { name: 'Create block' }));

    expect(await screen.findByRole('cell', { name: 'Flaky tests' })).toBeTruthy();
    expect(sent).toEqual({
      id: 'flaky-tests',
      name: 'Flaky tests',
      description: 'Run a failing test three times before blaming the change.',
      actors: ['resolver'],
      text: NEW_BLOCK.text,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('Given New block left empty, when it is created, then each field says what it needs and nothing reaches the API', async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      get(BLOCKS, ALL),
      http.post(apiUrl(BLOCKS), () => {
        posted = true;
        return HttpResponse.json(NEW_BLOCK);
      }),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'New block' }));
    const dialog = await screen.findByRole('dialog', { name: 'New block' });
    await user.type(within(dialog).getByLabelText('Id'), 'Flaky Tests');
    await user.click(within(dialog).getByRole('button', { name: 'Create block' }));

    expect(
      await within(dialog).findByText(
        'Enter lowercase words joined by hyphens, at most 60 characters.',
      ),
    ).toBeTruthy();
    expect(within(dialog).getByText('Enter a name of at most 80 characters.')).toBeTruthy();
    expect(within(dialog).getByText('Enter a description of at most 500 characters.')).toBeTruthy();
    expect(within(dialog).getByText('Choose at least one agent.')).toBeTruthy();
    expect(
      within(dialog).getByText('Write the text of the block, at most 100,000 characters.'),
    ).toBeTruthy();
    expect(posted).toBe(false);
  });

  test.each([
    {
      code: 'UNKNOWN_PLACEHOLDERS',
      message: 'These placeholders are not filled for the Resolver: {{planTitle}}',
    },
    {
      code: 'BLOCK_RESTATES_THE_CORE',
      message:
        'A block never restates the Core instructions: it names the workflow tools `claim_ticket`.',
    },
    { code: 'BUILTIN_BLOCK_ID_TAKEN', message: 'A built-in block has the id testing already.' },
  ])(
    'Given New block refused $code by the API, when it is created, then the refusal’s sentence is said in the dialog, kept open, until a field is edited',
    async ({ code, message }) => {
      const user = userEvent.setup();
      server.use(
        get(BLOCKS, ALL),
        http.post(apiUrl(BLOCKS), () =>
          refusal(code === 'BUILTIN_BLOCK_ID_TAKEN' ? 409 : 400, { code, message }),
        ),
      );
      openPage();

      await user.click(await screen.findByRole('button', { name: 'New block' }));
      const dialog = await screen.findByRole('dialog', { name: 'New block' });
      await user.type(within(dialog).getByLabelText('Id'), 'testing');
      await user.type(within(dialog).getByLabelText('Name'), 'Testing again');
      await user.type(within(dialog).getByLabelText('Description'), 'Once more.');
      await user.click(within(dialog).getByRole('checkbox', { name: 'Resolver' }));
      typeText(editorIn(dialog), 'Plan {{planTitle}} with claim_ticket.');
      await user.click(within(dialog).getByRole('button', { name: 'Create block' }));

      expect(await within(dialog).findByText(message)).toBeTruthy();
      expect(screen.getByRole('dialog', { name: 'New block' })).toBeTruthy();
      await user.type(within(dialog).getByLabelText('Name'), '!');
      expect(within(dialog).queryByText(message)).toBeNull();
    },
  );

  test('Given a block’s text, when its actors change, then the placeholders none of them fills are marked, and those any of them fills are not', async () => {
    const user = userEvent.setup();
    server.use(get(BLOCKS, ALL));
    openPage();

    await user.click(await screen.findByRole('button', { name: 'New block' }));
    const dialog = await screen.findByRole('dialog', { name: 'New block' });
    typeText(editorIn(dialog), 'Plan {{planTitle}} in {{repoName}}.');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Triage' }));

    await waitFor(() => expect(unknownMarksIn(dialog)).toEqual(['planTitle']));
    expect(dialog.querySelector('[data-placeholder="planTitle"]')?.getAttribute('title')).toBe(
      'Not filled for the Triage',
    );

    await user.click(within(dialog).getByRole('checkbox', { name: 'Planner' }));

    await waitFor(() => expect(unknownMarksIn(dialog)).toEqual([]));
  });

  test('Given Edit of a block, when its name is changed, then every field is sent again — never its id nor its position — and the list is read again', async () => {
    const user = userEvent.setup();
    const state = listedFrom(ALL);
    let sent: unknown = null;
    server.use(
      http.patch(apiUrl(`${BLOCKS}/testing`), async ({ request }) => {
        sent = await request.json();
        const renamed: BuiltinPromptBlockView = {
          id: testingBlock.id,
          name: 'Tests first',
          description: testingBlock.description,
          actors: testingBlock.actors,
          text: testingBlock.text,
          position: testingBlock.position,
          updatedAt: testingBlock.updatedAt,
        };
        state.listed = [roleBlock, renamed, scopeBlock];
        return HttpResponse.json(renamed);
      }),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Actions for Testing' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Testing' });
    expect(within(dialog).queryByLabelText('Id')).toBeNull();
    expect(
      (
        within(dialog).getByRole('checkbox', { name: 'Resolver' }) as HTMLButtonElement
      ).getAttribute('aria-checked'),
    ).toBe('true');
    expect(editorIn(dialog).state.doc.toString()).toBe(testingBlock.text);
    const name = within(dialog).getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Tests first');
    await user.click(within(dialog).getByRole('button', { name: 'Save block' }));

    expect(await screen.findByRole('cell', { name: 'Tests first' })).toBeTruthy();
    expect(sent).toEqual({
      name: 'Tests first',
      description: testingBlock.description,
      actors: ['resolver'],
      text: testingBlock.text,
    });
  });

  test('Given Move up on a block, when it is pressed, then its position and its neighbour’s are swapped, one write each, and the list is read again in the new order', async () => {
    const user = userEvent.setup();
    const state = listedFrom(ALL);
    const writes: { id: string | undefined; body: unknown }[] = [];
    server.use(
      http.patch(apiUrl(`${BLOCKS}/:id`), async ({ params, request }) => {
        writes.push({ id: params.id?.toString(), body: await request.json() });
        state.listed = [testingBlock, roleBlock, scopeBlock];
        return HttpResponse.json(testingBlock);
      }),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Move Testing up' }));

    await waitFor(() =>
      expect(
        screen
          .getAllByRole('row')
          .slice(1)
          .map((row) => within(row).getAllByRole('cell')[0]?.textContent),
      ).toEqual(['Testing', 'Role and objective', 'Scope']),
    );
    expect(writes).toEqual([
      { id: 'testing', body: { position: 0 } },
      { id: 'role-and-objective', body: { position: 1 } },
    ]);
  });

  test('Given a move refused, when it is pressed, then its sentence is said beside the row and the list is read again', async () => {
    const user = userEvent.setup();
    let reads = 0;
    server.use(
      http.get(apiUrl(BLOCKS), () => {
        reads += 1;
        return HttpResponse.json(ALL);
      }),
      http.patch(apiUrl(`${BLOCKS}/:id`), () =>
        refusal(404, {
          code: 'BUILTIN_BLOCK_NOT_FOUND',
          message: 'No built-in block has the id testing.',
        }),
      ),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Move Testing down' }));

    const row = await rowOf('Testing');
    expect(await within(row).findByText('No built-in block has the id testing.')).toBeTruthy();
    await waitFor(() => expect(reads).toBe(2));
  });

  test('Given Delete of a block, when it is confirmed, then it is deleted, said so, and the list is read again without it', async () => {
    const user = userEvent.setup();
    const state = listedFrom(ALL);
    let deleted = false;
    server.use(
      http.delete(apiUrl(`${BLOCKS}/testing`), () => {
        deleted = true;
        state.listed = [roleBlock, scopeBlock];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Actions for Testing' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete the block Testing?' });
    expect(
      within(confirm).getByText(
        "Members' prompts that already contain this block keep their copy.",
      ),
    ).toBeTruthy();
    await user.click(within(confirm).getByRole('button', { name: 'Delete block' }));

    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Testing' })).toBeNull());
    expect(deleted).toBe(true);
    expect(await screen.findByText('Testing deleted.')).toBeTruthy();
  });
});
