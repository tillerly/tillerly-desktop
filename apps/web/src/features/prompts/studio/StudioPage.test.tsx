import type {
  ActivateVersionBody,
  SaveDraftBody,
  SaveVersionBody,
  DraftSavedView,
  PromptLibraryView,
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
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
  CORE_TEXT,
  DRAFT_CHANGED_AT,
  libraryView,
  promptSummary,
  promptView,
  VERSION_SAVED_AT,
  versionsOf,
} from '@/mocks/fixtures/prompts';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { LIVE_CLASS } from '@tillerly/ui/organisms/markdown-live';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { aWindowThatResizes, inAWideWindow } from '@/test/window';
import { PROMPT_PAGE } from '../pages';
import { PROMPT_ROUTE } from '@/lib/pages/paths/prompts';
import { keepSidePanel } from './side-panel';
import { DRAFT_AUTOSAVE_MS } from './studio';

// The Prompt Studio over MSW: the five views switched through without typing, the text byte for
// byte; the side panels one at a time, Edit drawn as a document and Markdown as its source; a
// change saved two seconds later with the instant read; a draft changed elsewhere never
// overwritten, and one the API cannot save; Save version with a description, then Activate from its
// toast; an unknown placeholder said in the dialog, which stays open; Activate in the header; the
// Effective prompt's three layers, or the Policy adding nothing; HTML read as text; an archived
// prompt read-only; a version read under its band; the prompt unreadable; and the panels as sheets
// on a narrow window, the editor kept across a resize.

const CAREFUL = promptSummary('prompt-careful', 'Careful resolver', 3);
const CAREFUL_PATH = `/prompts/resolver/${CAREFUL.id}`;
const SAVED_AT = '2026-11-25T10:00:05.000Z';
// Longer than the autosave's wait, so that a save expected has had its time.
const AFTER_AUTOSAVE = { timeout: DRAFT_AUTOSAVE_MS + 2000 };
const RESOLVER_NOTE = "## What your member's Policy gives this session\n\n- `$GCP_TOKEN` is set.";

// What the Studio sent, write by write.
interface Sent {
  drafts: SaveDraftBody[];
  versions: SaveVersionBody[];
  activated: ActivateVersionBody[];
}

// How the API answers the draft's saves: as it should, as another tab having saved first, or not.
type DraftAnswer = 'saved' | 'changed elsewhere' | 'down';

interface Held {
  library: PromptLibraryView;
  prompt: PromptView;
  draft: DraftAnswer;
  // What a save of the draft waits for before it is answered, when a test holds it.
  saving?: Promise<void>;
}

const savedDraft = () => HttpResponse.json({ updatedAt: SAVED_AT } satisfies DraftSavedView);

const answering = (held: Held): Sent => {
  const sent: Sent = { drafts: [], versions: [], activated: [] };
  const draftAnswers: Record<DraftAnswer, (body: SaveDraftBody) => Response> = {
    saved: savedDraft,
    'changed elsewhere': () =>
      refusal(409, { code: 'DRAFT_CHANGED', message: 'The draft changed since it was read.' }),
    down: () => refusal(500, { code: 'INTERNAL_ERROR', message: 'The draft could not be saved.' }),
  };
  server.use(
    http.get(apiUrl('/prompts'), () => HttpResponse.json(held.library)),
    http.get(apiUrl('/prompts/:id'), () => HttpResponse.json(held.prompt)),
    // The Block Library's own read: none here, its tests are BlockLibrary.test.tsx's.
    http.get(apiUrl('/prompt-blocks'), () => HttpResponse.json([])),
    http.put(apiUrl('/prompts/:id/draft'), async ({ request }) => {
      const body = (await request.json()) as SaveDraftBody;
      sent.drafts.push(body);
      await held.saving;
      return draftAnswers[held.draft](body);
    }),
    http.post(apiUrl('/prompts/:id/versions'), async ({ request }) => {
      const body = (await request.json()) as SaveVersionBody;
      sent.versions.push(body);
      if (held.prompt.draft.text.includes('{{repoNmae}}')) {
        return refusal(400, {
          code: 'UNKNOWN_PLACEHOLDERS',
          message: 'These placeholders are not filled for the resolver: repoNmae.',
        });
      }
      const version: PromptVersionView = {
        id: `${CAREFUL.id}-v4`,
        number: 4,
        description: body.description ?? null,
        createdAt: VERSION_SAVED_AT,
        text: held.prompt.draft.text,
      };
      return HttpResponse.json(version);
    }),
    http.put(apiUrl('/prompts/active/:actorType'), async ({ request }) => {
      sent.activated.push((await request.json()) as ActivateVersionBody);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
};

// The Careful resolver of the Resolver, its draft as given; the library with its actor's note.
const held = (prompt: PromptView, policyNote = '', active = activeVersion(CAREFUL, 2)): Held => ({
  library: libraryView(actorPrompts('resolver', [CAREFUL], active, policyNote)),
  prompt,
  draft: 'saved',
});

const careful = (text: string, archived = false): PromptView => {
  const prompt = promptView('resolver', CAREFUL, null, archived);
  return {
    id: prompt.id,
    actorType: prompt.actorType,
    name: prompt.name,
    originRevision: prompt.originRevision,
    fromFirstVersion: prompt.fromFirstVersion,
    archived: prompt.archived,
    draft: { text, updatedAt: DRAFT_CHANGED_AT },
    versions: prompt.versions,
  };
};

// The same prompt with versions 1 to `count`: as it is read again once a version is saved.
const withVersions = (prompt: PromptView, count: number): PromptView => ({
  id: prompt.id,
  actorType: prompt.actorType,
  name: prompt.name,
  originRevision: prompt.originRevision,
  fromFirstVersion: prompt.fromFirstVersion,
  archived: prompt.archived,
  draft: prompt.draft,
  versions: versionsOf(prompt.id, count),
});

const Shown = ({ page }: { page: PageDescriptor }) => page.render(useParams());

const openStudio = (route = CAREFUL_PATH) =>
  renderRoutes(
    [
      {
        path: PROMPT_ROUTE,
        element: (
          <>
            <Shown page={PROMPT_PAGE} />
            <Toaster />
          </>
        ),
      },
    ],
    route,
    meView(),
  );

// The draft's editor, once the Studio has read the prompt: CodeMirror's view behind its text box.
const editorOf = async (name = CAREFUL.name): Promise<EditorView> => {
  const content = await screen.findByRole('textbox', { name: `Text of ${name}` });
  const view = EditorView.findFromDOM(content);
  if (view === null) {
    throw new Error('No editor behind the text box');
  }
  return view;
};

// What a member typing at the end of the text does to it: one change, as the keyboard makes it.
const typeAtEnd = (view: EditorView, typed: string) =>
  view.dispatch({
    changes: { from: view.state.doc.length, insert: typed },
    userEvent: 'input.type',
  });

const draftState = (): HTMLElement => screen.getByRole('status');

// A case waits out the real autosave, once or twice: under the whole suite's load, more than the
// default five seconds.
const STUDIO_TEST_TIMEOUT = { timeout: 4 * DRAFT_AUTOSAVE_MS + 7000 };

describe(
  'the Prompt Studio: one text, five views, its draft saved by itself',
  STUDIO_TEST_TIMEOUT,
  () => {
    // The side panel beside the document, as on a window from WIDE_PANES.
    inAWideWindow();

    test('Given a prompt opened, when the five views are switched through without typing, then the text stays byte for byte as the API answered it and no draft is sent', async () => {
      const text = 'Lead.\r\n\r\n## Testing  \r\n\r\nRun <error> as {{repoName}}.\r\n';
      const sent = answering(held(careful(text)));
      openStudio();
      const user = userEvent.setup();

      const view = await editorOf();
      for (const mode of ['Outline', 'Preview', 'Split', 'Markdown', 'Edit']) {
        await user.click(screen.getByRole('radio', { name: mode }));
      }
      await new Promise((resolve) => setTimeout(resolve, DRAFT_AUTOSAVE_MS + 300));

      expect(view.state.sliceDoc()).toBe(text);
      expect(sent.drafts).toEqual([]);
      within(draftState()).getByText('Draft saved');
      screen.getByText('Windows line breaks are kept');
    });

    test('Given a draft with Windows line breaks, when a section is moved in the outline, then the whole section moves and every line break is kept', async () => {
      const section = (title: string) => `## ${title}\r\n\r\nOf ${title}.\r\n\r\n`;
      const text = ['Lead.\r\n\r\n', section('One'), section('Two'), section('Three')].join('');
      answering(held(careful(text)));
      openStudio();
      const user = userEvent.setup();
      const view = await editorOf();

      await user.click(screen.getByRole('radio', { name: 'Outline' }));
      await user.click(screen.getByRole('button', { name: 'Move Three up' }));

      expect(view.state.sliceDoc()).toBe(
        ['Lead.\r\n\r\n', section('One'), section('Three'), section('Two')].join(''),
      );
    });

    test('Given a prompt opened, then the document is alone; Add blocks opens the Block Library beside it, History replaces it with the Version History, and History again closes it', async () => {
      window.localStorage.clear();
      answering(held(careful('Resolve carefully.')));
      openStudio();
      const user = userEvent.setup();
      await editorOf();

      expect(screen.queryByRole('complementary', { name: 'Block library' })).toBeNull();
      expect(screen.queryByRole('complementary', { name: 'Versions' })).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Add blocks' }));
      screen.getByRole('complementary', { name: 'Block library' });
      screen.getByRole('button', { name: 'Add blocks', pressed: true });

      await user.click(screen.getByRole('button', { name: 'History' }));
      screen.getByRole('complementary', { name: 'Versions' });
      expect(screen.queryByRole('complementary', { name: 'Block library' })).toBeNull();

      await user.click(screen.getByRole('button', { name: 'History' }));
      expect(screen.queryByRole('complementary', { name: 'Versions' })).toBeNull();
    });

    test('Given a prompt opened, then Edit draws it as a document — no line numbers —; Markdown shows its source with them; and the text is the same in both', async () => {
      const text = '## Testing\n\nRun **every** test.\n';
      answering(held(careful(text)));
      openStudio();
      const user = userEvent.setup();
      const view = await editorOf();

      screen.getByRole('radio', { name: 'Edit', checked: true });
      await waitFor(() => expect(view.dom.classList.contains(LIVE_CLASS)).toBe(true));
      expect(view.dom.querySelector('.cm-lineNumbers')).toBeNull();

      await user.click(screen.getByRole('radio', { name: 'Markdown' }));
      await waitFor(() => expect(view.dom.classList.contains(LIVE_CLASS)).toBe(false));
      expect(view.dom.querySelector('.cm-lineNumbers')).not.toBeNull();
      expect(view.state.sliceDoc()).toBe(text);
    });

    test('Given a change typed, when two seconds pass, then the draft is sent with the instant it was read at, and the header goes from Unsaved changes to Draft saved', async () => {
      const sent = answering(held(careful('Resolve carefully.')));
      openStudio();

      typeAtEnd(await editorOf(), ' Always.');

      await within(draftState()).findByText('Unsaved changes');
      await waitFor(() => within(draftState()).getByText('Draft saved'), AFTER_AUTOSAVE);
      expect(sent.drafts).toEqual([
        { text: 'Resolve carefully. Always.', expectedUpdatedAt: DRAFT_CHANGED_AT },
      ]);
    });

    test('Given a change on its way to the server, when it is undone before the answer, then the header says Unsaved changes — the server is about to hold the change —, and the text undone to is sent after it', async () => {
      const state = held(careful('Resolve carefully.'));
      let answer = (): void => undefined;
      state.saving = new Promise<void>((resolve) => (answer = resolve));
      const sent = answering(state);
      openStudio();
      const view = await editorOf();
      typeAtEnd(view, ' Always.');
      await waitFor(() => within(draftState()).getByText('Saving…'), AFTER_AUTOSAVE);

      view.dispatch({
        changes: { from: 'Resolve carefully.'.length, to: view.state.doc.length, insert: '' },
        userEvent: 'undo',
      });

      await within(draftState()).findByText('Unsaved changes');
      answer();
      await waitFor(() => within(draftState()).getByText('Draft saved'), AFTER_AUTOSAVE);
      expect(sent.drafts.map((draft) => draft.text)).toEqual([
        'Resolve carefully. Always.',
        'Resolve carefully.',
      ]);
    });

    test('Given a save that failed, when the change is undone to what the server holds, then the header says Draft saved: nothing is left to send', async () => {
      const state = held(careful('Resolve carefully.'));
      let answer = (): void => undefined;
      state.saving = new Promise<void>((resolve) => (answer = resolve));
      state.draft = 'down';
      const sent = answering(state);
      openStudio();
      const view = await editorOf();
      typeAtEnd(view, ' Always.');
      await waitFor(() => within(draftState()).getByText('Saving…'), AFTER_AUTOSAVE);
      view.dispatch({
        changes: { from: 'Resolve carefully.'.length, to: view.state.doc.length, insert: '' },
        userEvent: 'undo',
      });
      answer();

      await waitFor(() => within(draftState()).getByText('Draft not saved'));
      await waitFor(() => within(draftState()).getByText('Draft saved'), AFTER_AUTOSAVE);
      expect(sent.drafts).toHaveLength(1);
    });

    test('Given the draft saved in another tab, when this one saves, then it says Changed elsewhere, sends nothing more, and Load the saved draft shows what the other tab saved', async () => {
      const state = held(careful('Resolve carefully.'));
      state.draft = 'changed elsewhere';
      const sent = answering(state);
      openStudio();
      const user = userEvent.setup();
      const view = await editorOf();

      typeAtEnd(view, ' Mine.');
      const banner = await screen.findByText(
        'This draft was changed in another tab or window',
        undefined,
        AFTER_AUTOSAVE,
      );
      within(draftState()).getByText('Changed elsewhere');
      typeAtEnd(view, ' More.');
      await new Promise((resolve) => setTimeout(resolve, DRAFT_AUTOSAVE_MS + 300));
      expect(sent.drafts).toHaveLength(1);

      state.prompt = careful('Theirs.');
      state.draft = 'saved';
      const notice = banner.closest<HTMLElement>('[role="alert"]') ?? document.body;
      await user.click(within(notice).getByRole('button', { name: 'Load the saved draft' }));

      await waitFor(() => expect(view.state.sliceDoc()).toBe('Theirs.'));
      within(draftState()).getByText('Draft saved');
    });

    test('Given a draft with Windows line breaks changed in another tab to one with none, when the saved draft is loaded, then its lines are lines, its text is the API’s byte for byte, and nothing is sent', async () => {
      const state = held(careful('One.\r\nTwo.\r\n'));
      state.draft = 'changed elsewhere';
      const sent = answering(state);
      openStudio();
      const user = userEvent.setup();
      const view = await editorOf();
      typeAtEnd(view, 'Mine.');
      await screen.findByText(
        'This draft was changed in another tab or window',
        undefined,
        AFTER_AUTOSAVE,
      );

      const theirs = 'Three.\nFour.\nFive.';
      state.prompt = careful(theirs);
      state.draft = 'saved';
      await user.click(screen.getByRole('button', { name: 'Load the saved draft' }));

      await waitFor(() => expect(view.state.sliceDoc()).toBe(theirs));
      expect(view.state.doc.lines).toBe(3);
      await new Promise((resolve) => setTimeout(resolve, DRAFT_AUTOSAVE_MS + 300));
      expect(sent.drafts).toHaveLength(1);
      within(draftState()).getByText('Draft saved');
    });

    test('Given a draft the API cannot save, when it is sent, then the header says Draft not saved with Try again', async () => {
      const state = held(careful('Resolve carefully.'));
      state.draft = 'down';
      answering(state);
      openStudio();

      typeAtEnd(await editorOf(), ' Again.');

      await waitFor(() => within(draftState()).getByText('Draft not saved'), AFTER_AUTOSAVE);
      screen.getByRole('button', { name: 'Try again' });
    });

    test('Given a draft, when Save version is confirmed with a description, then the draft is saved first, the version is sent, and the toast offers to activate it, confirmed first', async () => {
      const state = held(careful('Resolve carefully.'));
      const sent = answering(state);
      openStudio();
      const user = userEvent.setup();

      typeAtEnd(await editorOf(), ' Now.');
      state.prompt = careful('Resolve carefully. Now.');
      await user.click(screen.getByRole('button', { name: 'Save version' }));
      const dialog = await screen.findByRole('dialog', { name: 'Save the draft as version 4' });
      await user.type(
        within(dialog).getByRole('textbox', { name: 'Description, optional' }),
        'Shorter',
      );
      await user.click(within(dialog).getByRole('button', { name: 'Save version 4' }));

      await screen.findByText('Version 4 saved');
      expect(sent.drafts).toEqual([
        { text: 'Resolve carefully. Now.', expectedUpdatedAt: DRAFT_CHANGED_AT },
      ]);
      expect(sent.versions).toEqual([{ description: 'Shorter' }]);

      // A plain click: the toast holds the pointer, which jsdom cannot capture.
      screen.getByRole('button', { name: 'Activate…' }).click();
      const confirm = await screen.findByRole('alertdialog', {
        name: 'Activate version 4 of Careful resolver?',
      });
      await user.click(within(confirm).getByRole('button', { name: 'Activate version 4' }));
      await waitFor(() => expect(sent.activated).toEqual([{ versionId: `${CAREFUL.id}-v4` }]));
    });

    test('Given Save version confirmed, when the prompt is read again with its new version before the dialog closes, then the dialog still names the version it saved', async () => {
      const state = held(careful('Resolve carefully.'));
      const sent = answering(state);
      // Once the version is made, the prompt read again has it, and the library answers only when the
      // case lets it: the dialog stays open on the prompt read again, whose next version is the fifth.
      let reread = false;
      let answerLibrary = () => undefined as void;
      const libraryAnswered = new Promise<void>((resolve) => {
        answerLibrary = resolve;
      });
      server.use(
        http.get(apiUrl('/prompts/:id'), () => {
          reread = sent.versions.length > 0;
          return HttpResponse.json(reread ? withVersions(state.prompt, 4) : state.prompt);
        }),
        http.get(apiUrl('/prompts'), async () => {
          if (sent.versions.length > 0) {
            await libraryAnswered;
          }
          return HttpResponse.json(state.library);
        }),
      );
      openStudio();
      const user = userEvent.setup();

      await user.click(await screen.findByRole('button', { name: 'Save version' }));
      const dialog = await screen.findByRole('dialog', { name: 'Save the draft as version 4' });
      await user.click(within(dialog).getByRole('button', { name: 'Save version 4' }));

      // The header, hidden behind the modal dialog, offers v4: the Studio has the prompt read again.
      await waitFor(() => expect(reread).toBe(true));
      await screen.findByText('Activate v4');
      screen.getByRole('dialog', { name: 'Save the draft as version 4' });
      answerLibrary();
      await screen.findByText('Version 4 saved');
    });

    test('Given a draft naming a placeholder the Resolver never fills, when Save version is confirmed, then the dialog names it and stays open, and the status line counts it', async () => {
      answering(held(careful('Work in {{repoNmae}}.')));
      openStudio();
      const user = userEvent.setup();
      await editorOf();

      screen.getByText('1 unknown placeholder');
      await user.click(screen.getByRole('button', { name: 'Save version' }));
      const dialog = await screen.findByRole('dialog', { name: 'Save the draft as version 4' });
      await user.click(within(dialog).getByRole('button', { name: 'Save version 4' }));

      expect(
        await within(dialog).findByText(
          'These placeholders are not filled for the Resolver: {{repoNmae}}. Fix them to save a version.',
        ),
      ).toBeTruthy();
    });

    test('Given the newest version not active, when Activate v3 is confirmed in the header, then version 3 is sent', async () => {
      const sent = answering(held(careful('Resolve carefully.')));
      openStudio();
      const user = userEvent.setup();
      await editorOf();

      screen.getByText('Active · v2');
      await user.click(screen.getByRole('button', { name: 'Activate v3' }));
      const confirm = await screen.findByRole('alertdialog', {
        name: 'Activate version 3 of Careful resolver?',
      });
      await user.click(within(confirm).getByRole('button', { name: 'Activate version 3' }));

      await waitFor(() => expect(sent.activated).toEqual([{ versionId: `${CAREFUL.id}-v3` }]));
    });

    test('Given Preview › Effective prompt, when it opens, then it shows the Core instructions, ## Instructions with the draft, the member’s Policy note, and the placeholders with their meaning', async () => {
      answering(held(careful('Work in {{repoName}} and {{repoNmae}}.'), RESOLVER_NOTE));
      openStudio(`${CAREFUL_PATH}?mode=preview`);
      const user = userEvent.setup();

      await user.click(await screen.findByRole('radio', { name: 'Effective prompt' }));

      await user.click(screen.getByRole('button', { name: 'View core instructions' }));
      screen.getByText(/Core line 1\./);
      expect(CORE_TEXT).toContain('Core line 8.');
      screen.getByRole('heading', { name: '## Instructions' });
      screen.getByRole('heading', { name: 'Your Policy note for the Resolver' });
      screen.getByText(/\$GCP_TOKEN/);
      screen.getByText('the repository’s name, in every session');
      screen.getByText('Not filled for the Resolver');
    });

    test('Given a member whose Policy adds nothing, when the Effective prompt opens, then it says so and links to Policies', async () => {
      answering(held(careful('Resolve.')));
      openStudio(`${CAREFUL_PATH}?mode=preview`);
      const user = userEvent.setup();

      await user.click(await screen.findByRole('radio', { name: 'Effective prompt' }));

      screen.getByText(/Your Policy adds nothing to the Resolver’s prompt\./);
      expect(screen.getByRole('link', { name: 'Open Policies' }).getAttribute('href')).toBe(
        pageInTenant('/policies'),
      );
    });

    test('Given a text holding HTML, when it is previewed, then the tags read as text and nothing is run', async () => {
      answering(held(careful('Report <error> and <script>alert(1)</script>.')));
      openStudio(`${CAREFUL_PATH}?mode=preview`);

      // The editor, hidden, holds the text too: the preview's is a paragraph.
      const read = await screen.findAllByText(
        /^Report <error> and <script>alert\(1\)<\/script>\.$/,
      );
      expect(read.map((element) => element.tagName)).toContain('P');
      screen.getByText('HTML is shown as text');
      expect(document.querySelector('script')).toBeNull();
    });

    test('Given an archived prompt, when it opens, then the whole Studio is read-only: no Save version, no Activate, nothing typed is sent', async () => {
      const sent = answering(held(careful('Resolve carefully.', true)));
      openStudio();

      const view = await editorOf();

      screen.getByText('Archived prompt · read-only');
      screen.getByRole('button', { name: 'Duplicate as a new prompt' });
      expect(screen.queryByRole('button', { name: 'Save version' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Activate v3' })).toBeNull();
      expect(view.state.readOnly).toBe(true);
      expect(sent.drafts).toEqual([]);
    });

    test('Given a version in the URL, when the Studio opens, then it is read-only under its band, and Back to the draft shows the draft', async () => {
      answering(held(careful('The draft.')));
      server.use(
        http.get(apiUrl('/prompts/:id/versions/:number'), () =>
          HttpResponse.json({
            id: `${CAREFUL.id}-v2`,
            number: 2,
            description: 'Change 2',
            createdAt: VERSION_SAVED_AT,
            text: 'Version two.',
          } satisfies PromptVersionView),
        ),
      );
      const { router } = openStudio(`${CAREFUL_PATH}?version=2`);
      const user = userEvent.setup();

      await screen.findByText(/^Version 2 · saved .* · read-only$/);
      await user.click(screen.getByRole('button', { name: 'Back to the draft' }));

      expect(router.state.location.search).toBe('');
      expect((await editorOf()).state.sliceDoc()).toBe('The draft.');
    });

    test('Given a prompt that cannot be read, when the Studio opens, then it says the draft is safe, with Try again and Back to the Library', async () => {
      server.use(
        http.get(apiUrl('/prompts'), () => HttpResponse.json(libraryView())),
        http.get(apiUrl('/prompts/:id'), () =>
          refusal(500, { code: 'INTERNAL_ERROR', message: 'The prompt could not be read.' }),
        ),
      );
      openStudio();

      await screen.findByText(/Your draft is safe on the server/);
      screen.getByRole('button', { name: 'Try again' });
      expect(screen.getByRole('link', { name: 'Back to the Library' }).getAttribute('href')).toBe(
        pageInTenant('/prompts/resolver'),
      );
    });
  },
);

describe('the Prompt Studio on a narrow window', STUDIO_TEST_TIMEOUT, () => {
  test('Given a narrow window and the Block Library kept open, when the Studio opens, then the document is alone; Add blocks opens the library as a sheet over it, and Esc closes it', async () => {
    keepSidePanel('blocks');
    answering(held(careful('Resolve carefully.')));
    openStudio();
    const user = userEvent.setup();
    await editorOf();

    expect(screen.queryByRole('dialog', { name: 'Block library' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Add blocks' }));
    const sheet = await screen.findByRole('dialog', { name: 'Block library' });
    within(sheet).getByRole('searchbox', { name: 'Search blocks' });

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Block library' })).toBeNull());
    screen.getByRole('button', { name: 'Add blocks', pressed: false });
  });
});

describe('the Prompt Studio as its window is resized', STUDIO_TEST_TIMEOUT, () => {
  const browserWindow = aWindowThatResizes();

  test('Given the Block Library open and text typed, when the window narrows then widens again, then the editor is the same one with what was typed, no sheet opens by itself, and the library comes back beside it', async () => {
    window.localStorage.clear();
    answering(held(careful('Resolve carefully.')));
    openStudio();
    const user = userEvent.setup();
    const view = await editorOf();
    await user.click(screen.getByRole('button', { name: 'Add blocks' }));
    screen.getByRole('complementary', { name: 'Block library' });
    typeAtEnd(view, ' Now.');

    browserWindow.resize(false);

    expect(await editorOf()).toBe(view);
    expect(view.state.sliceDoc()).toBe('Resolve carefully. Now.');
    expect(screen.queryByRole('dialog', { name: 'Block library' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Block library' })).toBeNull();

    browserWindow.resize(true);

    expect(await editorOf()).toBe(view);
    expect(view.state.sliceDoc()).toBe('Resolve carefully. Now.');
    await screen.findByRole('complementary', { name: 'Block library' });
  });

  test('Given a narrow window and the history open over the document, when a version is chosen in it, then the sheet closes on the version read', async () => {
    window.localStorage.clear();
    answering(held(careful('Resolve carefully.')));
    const { router } = openStudio();
    const user = userEvent.setup();
    await editorOf();
    browserWindow.resize(false);

    await user.click(screen.getByRole('button', { name: 'History' }));
    const sheet = await screen.findByRole('dialog', { name: 'Versions' });
    await user.click(within(sheet).getByRole('button', { name: /^Version 2/ }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Versions' })).toBeNull());
    expect(router.state.location.search).toContain('version=2');
  });
});
