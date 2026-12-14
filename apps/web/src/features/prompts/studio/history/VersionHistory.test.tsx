import type {
  ActivateVersionBody,
  PromptLibraryView,
  PromptVersionSummary,
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { EditorView } from '@codemirror/view';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { describe, expect, test } from 'vitest';
import type { PageDescriptor } from '@/lib/pages/page';
import { meView } from '@/mocks/fixtures/members';
import {
  activeVersion,
  actorPrompts,
  DEFAULT_INSTRUCTIONS,
  DRAFT_CHANGED_AT,
  INSTRUCTIONS_REVISION,
  libraryView,
  promptSummary,
  promptView,
} from '@/mocks/fixtures/prompts';
import { apiUrl } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes } from '@/test/render';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { inAWideWindow } from '@/test/window';
import { PROMPT_PAGE } from '../../pages';
import { PROMPT_ROUTE } from '@/lib/pages/paths/prompts';
import { keepSidePanel } from '../side-panel';

// The Version History of the Prompt Studio over MSW: the draft, the versions newest first with the
// active one marked, and the Default instructions a prompt started from (none for a blank prompt);
// a version read-only under its band and Back to the draft; the rows reached by the keyboard;
// Compare, its count and its sides; a version restored and a version activated, each asked first;
// the header's one action on a version read; an archived prompt's version, which nothing restores
// or activates.

const CAREFUL = promptSummary('prompt-careful', 'Careful resolver', 3);
const CAREFUL_PATH = `/prompts/resolver/${CAREFUL.id}`;
const RESTORED_AT = '2026-11-25T11:00:00.000Z';
const FIRST_SEEN_AT = '2026-11-12T08:00:00.000Z';

// Each version's text, by its number: what GET …/versions/:number answers.
const textOfVersion = (number: number): string =>
  `## Version ${number}\n\nResolve, take ${number}.`;

const versionView = (summary: PromptVersionSummary): PromptVersionView => ({
  id: summary.id,
  number: summary.number,
  description: summary.description,
  createdAt: summary.createdAt,
  text: textOfVersion(summary.number),
});

// The Careful resolver, its draft and its versions as given.
const carefulOf = (
  draftText: string,
  versions: PromptVersionSummary[],
  originRevision: string | null = INSTRUCTIONS_REVISION,
  archived = false,
): PromptView => {
  const prompt = promptView('resolver', CAREFUL, originRevision, archived);
  return {
    id: prompt.id,
    actorType: prompt.actorType,
    name: prompt.name,
    originRevision: prompt.originRevision,
    fromFirstVersion: prompt.fromFirstVersion,
    archived: prompt.archived,
    draft: { text: draftText, updatedAt: DRAFT_CHANGED_AT },
    versions,
  };
};

const VERSIONS = promptView('resolver', CAREFUL).versions;

interface Held {
  library: PromptLibraryView;
  prompt: PromptView;
}

// What the Studio sent: the versions restored, the versions activated.
interface Sent {
  restored: number[];
  activated: ActivateVersionBody[];
}

// The API restores as the real one does: the version's text becomes the next version and the draft.
const restoredOf = (held: Held, number: number): PromptVersionView => {
  const restored: PromptVersionSummary = {
    id: `${CAREFUL.id}-v${held.prompt.versions.length + 1}`,
    number: held.prompt.versions.length + 1,
    description: null,
    createdAt: RESTORED_AT,
  };
  held.prompt = {
    id: held.prompt.id,
    actorType: held.prompt.actorType,
    name: held.prompt.name,
    originRevision: held.prompt.originRevision,
    fromFirstVersion: held.prompt.fromFirstVersion,
    archived: held.prompt.archived,
    draft: { text: textOfVersion(number), updatedAt: RESTORED_AT },
    versions: held.prompt.versions.concat(restored),
  };
  return {
    id: restored.id,
    number: restored.number,
    description: null,
    createdAt: RESTORED_AT,
    text: textOfVersion(number),
  };
};

const answering = (held: Held): Sent => {
  const sent: Sent = { restored: [], activated: [] };
  server.use(
    http.get(apiUrl('/prompts'), () => HttpResponse.json(held.library)),
    http.get(apiUrl('/prompts/:id'), () => HttpResponse.json(held.prompt)),
    // The Block Library's own read: none here.
    http.get(apiUrl('/prompt-blocks'), () => HttpResponse.json([])),
    http.get(apiUrl('/prompts/:id/versions/:number'), ({ params }) => {
      const summary = held.prompt.versions.find(
        (version) => version.number === Number(params.number),
      );
      return summary === undefined
        ? new HttpResponse(null, { status: 404 })
        : HttpResponse.json(versionView(summary));
    }),
    http.get(apiUrl('/prompt-revisions/:hash'), () =>
      HttpResponse.json({
        actorType: 'resolver',
        part: 'instructions',
        text: DEFAULT_INSTRUCTIONS.resolver,
        firstSeenAt: FIRST_SEEN_AT,
      }),
    ),
    http.post(apiUrl('/prompts/:id/versions/:number/restore'), ({ params }) => {
      const number = Number(params.number);
      sent.restored.push(number);
      return HttpResponse.json(restoredOf(held, number));
    }),
    http.put(apiUrl('/prompts/active/:actorType'), async ({ request }) => {
      sent.activated.push((await request.json()) as ActivateVersionBody);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
};

const held = (prompt: PromptView): Held => ({
  library: libraryView(actorPrompts('resolver', [CAREFUL], activeVersion(CAREFUL, 2))),
  prompt,
});

const Shown = ({ page }: { page: PageDescriptor }) => page.render(useParams());

// The Studio, with the Version History the panel the member left open beside the document.
const openStudio = (route = CAREFUL_PATH) => {
  keepSidePanel('history');
  return renderRoutes(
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
};

const historyOf = async (): Promise<HTMLElement> =>
  screen.findByRole('complementary', { name: 'Versions' });

// The rows' titles, as the history lists them.
// Each row's title, by its mark (`data-history-title`), not by how it is drawn.
const rowTitles = (history: HTMLElement): string[] =>
  within(history)
    .getAllByRole('listitem')
    .map((row) => row.querySelector('[data-history-title]')?.textContent ?? '');

const rowNamed = (history: HTMLElement, name: RegExp): HTMLElement =>
  within(history).getByRole('button', { name });

// A row's ⋯ opened from the keyboard, as the history is walked without a pointer. jsdom lays nothing
// out: every rectangle is at 0, so the panels' resize handle takes every pointer press for its own.
const openMenu = async (user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement) => {
  trigger.focus();
  await user.keyboard('{Enter}');
};

const editorNamed = async (name: string): Promise<EditorView> => {
  const content = await screen.findByRole('textbox', { name });
  const view = EditorView.findFromDOM(content);
  if (view === null) {
    throw new Error(`No editor behind ${name}`);
  }
  return view;
};

const DRAFT_TEXT = '## Version 3\n\nResolve, take 3, and more.';

describe('the Version History of the Prompt Studio', () => {
  // The panel beside the document, as on a window from WIDE_PANES.
  inAWideWindow();

  test('Given three versions, v2 active, made from the default, then the history lists the draft, v3 to v1 with v2 marked Active, the Default instructions it started from and the current ones', async () => {
    answering(held(carefulOf(DRAFT_TEXT, VERSIONS)));
    openStudio();

    const history = await historyOf();

    expect(rowTitles(history)).toEqual([
      'Draft',
      'Version 3',
      'Version 2',
      'Version 1',
      'Default instructions it started from',
      'Current Default instructions',
    ]);
    within(rowNamed(history, /^Version 2/)).getByText('Active');
    await within(history).findByText(/· changed since v3$/);
    within(history).getByText('Unchanged');
    await within(history).findByText(/^revision 3f9a2c1 · /);
  });

  test('Given a prompt made from scratch, then the history has no Default instructions it started from', async () => {
    answering(held(carefulOf(DRAFT_TEXT, VERSIONS, null)));
    openStudio();

    const history = await historyOf();

    expect(
      within(history).queryByRole('button', { name: /^Default instructions it started from/ }),
    ).toBeNull();
    within(history).getByText('revision 3f9a2c1');
  });

  test('Given a version chosen, then it opens read-only under its band, cannot be typed in, and Back to the draft gives the editable draft back', async () => {
    answering(held(carefulOf(DRAFT_TEXT, VERSIONS)));
    const { router } = openStudio();
    const user = userEvent.setup();

    await user.click(rowNamed(await historyOf(), /^Version 1/));

    expect(router.state.location.search).toBe('?version=1');
    const band = await screen.findByText(/^Version 1 · saved .* · read-only$/);
    const version = await editorNamed(band.textContent);
    expect(version.state.sliceDoc()).toBe(textOfVersion(1));
    expect(version.state.readOnly).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Back to the draft' }));
    expect(router.state.location.search).toBe('');
    const draft = await editorNamed('Text of Careful resolver');
    expect(draft.state.readOnly).toBe(false);
    expect(draft.state.sliceDoc()).toBe(DRAFT_TEXT);
  });

  test('Given the keyboard on the history, then ↓ moves to the next row and ↵ opens it', async () => {
    answering(held(carefulOf(DRAFT_TEXT, VERSIONS)));
    const { router } = openStudio();
    const user = userEvent.setup();
    const history = await historyOf();

    rowNamed(history, /^Draft/).focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(document.activeElement).toBe(rowNamed(history, /^Version 2/));
    await user.keyboard('{Enter}');

    expect(router.state.location.search).toBe('?version=2');
  });

  test('Given Compare with the draft on v2, then both texts are compared and counted, each side can be changed to any side the history offers, and Close goes back to the draft', async () => {
    answering(held(carefulOf(DRAFT_TEXT, VERSIONS)));
    const { router } = openStudio();
    const user = userEvent.setup();
    const history = await historyOf();

    await openMenu(
      user,
      within(history).getByRole('button', { name: 'More actions for Version 2' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Compare with the draft' }));

    expect(router.state.location.search).toBe('?compare=2..draft');
    await screen.findByText('1 change');
    const first = screen.getByRole('combobox', { name: 'Compare' });
    expect(
      within(first)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Draft',
      'Active version',
      'Version 3',
      'Version 2',
      'Version 1',
      'Default instructions it started from',
      'Current Default instructions',
    ]);
    await user.selectOptions(screen.getByRole('combobox', { name: 'with' }), 'Version 2');
    await screen.findByText('No change between version 2 and version 2.');

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(router.state.location.search).toBe('');
  });

  test('Given v1, v2 and v3, when v1 is restored, then it is asked first, v1 is sent, the draft is v1’s text and the history lists version 4', async () => {
    const state = held(carefulOf(DRAFT_TEXT, VERSIONS));
    const sent = answering(state);
    openStudio();
    const user = userEvent.setup();
    const history = await historyOf();

    await openMenu(
      user,
      within(history).getByRole('button', { name: 'More actions for Version 1' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Restore as version 4' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Restore version 1 as version 4?',
    });
    within(confirm).getByText(/Versions 2 and 3 stay as they are\./);
    await user.click(within(confirm).getByRole('button', { name: 'Restore as version 4' }));

    await screen.findByText('Version 4 restored from version 1');
    expect(sent.restored).toEqual([1]);
    const draft = await editorNamed('Text of Careful resolver');
    await waitFor(() => expect(draft.state.sliceDoc()).toBe(textOfVersion(1)));
    await within(history).findByRole('button', { name: /^Version 4/ });
  });

  test('Given v3 not active, when it is activated from the history, then it is asked first and v3 is sent', async () => {
    const sent = answering(held(carefulOf(DRAFT_TEXT, VERSIONS)));
    openStudio();
    const user = userEvent.setup();
    const history = await historyOf();

    await openMenu(
      user,
      within(history).getByRole('button', { name: 'More actions for Version 2' }),
    );
    expect(screen.queryByRole('menuitem', { name: 'Activate' })).toBeNull();
    await user.keyboard('{Escape}');
    await openMenu(
      user,
      within(history).getByRole('button', { name: 'More actions for Version 3' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Activate' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Activate version 3 of Careful resolver?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Activate version 3' }));

    await waitFor(() => expect(sent.activated).toEqual([{ versionId: `${CAREFUL.id}-v3` }]));
  });

  test('Given v3 read while v2 runs, then the header’s one primary action is Activate version 3 — no Save version, no second Activate on the band —, asked first and sent; given v2 read, the version that runs, then the header offers nothing to activate', async () => {
    const sent = answering(held(carefulOf(DRAFT_TEXT, VERSIONS)));
    openStudio(`${CAREFUL_PATH}?version=3`);
    const user = userEvent.setup();
    await historyOf();

    const activate = await screen.findByRole('button', { name: 'Activate version 3' });
    expect(screen.queryByRole('button', { name: 'Save version' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Activate' })).toBeNull();
    await user.click(activate);
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Activate version 3 of Careful resolver?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Activate version 3' }));
    await waitFor(() => expect(sent.activated).toEqual([{ versionId: `${CAREFUL.id}-v3` }]));

    await user.click(within(await historyOf()).getByRole('button', { name: /^Version 2/ }));
    await screen.findByText(/^Version 2 · saved/);
    expect(screen.queryByRole('button', { name: /^Activate version/ })).toBeNull();
  });

  test('Given an archived prompt opened on a version from a session, then the version is read-only, and nothing restores or activates it', async () => {
    answering(held(carefulOf(DRAFT_TEXT, VERSIONS, INSTRUCTIONS_REVISION, true)));
    openStudio(`${CAREFUL_PATH}?version=2`);
    const user = userEvent.setup();

    await screen.findByText(/^Version 2 · saved .* · read-only$/);
    expect(screen.queryByRole('button', { name: 'Restore as version 4' })).toBeNull();
    await openMenu(
      user,
      within(await historyOf()).getByRole('button', { name: 'More actions for Version 2' }),
    );
    await screen.findByRole('menuitem', { name: 'Compare with the draft' });
    expect(screen.queryByRole('menuitem', { name: 'Restore as version 4' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Activate' })).toBeNull();
  });
});
