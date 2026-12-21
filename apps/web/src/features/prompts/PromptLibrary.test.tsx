import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  ActivateVersionBody,
  CreatePromptBody,
  RenamePromptBody,
  ActorPromptsView,
  PromptLibraryView,
  PromptSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { useParams } from 'react-router';
import type { PageDescriptor } from '@/lib/pages/page';
import { meView } from '@/mocks/fixtures/members';
import {
  activeVersion,
  actorPrompts,
  DEFAULT_INSTRUCTIONS,
  libraryView,
  promptSummary,
  promptView,
} from '@/mocks/fixtures/prompts';
import { date } from '@tillerly/ui/lib/format/format';
import { HELD_FRAMES } from '@tillerly/ui/lib/once/use-one-at-a-time';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { PromptsActorList } from './components/PromptsActorList';
import { activateChoicesOf, newPromptNameOf, promptsShownOf, recentVersionsOf } from './library';
import { PROMPT_PAGE, PROMPTS_ACTOR_PAGE } from './pages';
import { PROMPT_ROUTE, PROMPTS_ACTOR_ROUTE } from '@/lib/pages/paths/prompts';

// The Prompt Library over MSW, as the member drives it: the Resolver with no Custom prompt — the
// Default prompt runs, both starts offered, its Core instructions folded —; Customize default
// making a prompt and opening it in the Studio; a version activated and confirmed, then Back to the
// default; Archive refused on the prompt that runs, and `PROMPT_IS_ACTIVE` said when the page was
// behind; a prompt archived elsewhere leaving the Default prompt shown; the migrated notice;
// Rename, an empty name refused before anything is sent; New prompt from a version; the library
// unreadable, then Try again; an unknown actor; the sidebar's four actors with what each runs; and
// the Library's rules without a DOM.
//
// Seen failing with the newest-first order inverted.

const CAREFUL = promptSummary('prompt-careful', 'Careful resolver', 3);
const FAST = promptSummary('prompt-fast', 'Fast fixes', null);
const MIGRATED = promptSummary('prompt-first', 'Resolver prompt (first version)', 1, true);

// What the dashboard sent, write by write.
interface Sent {
  created: CreatePromptBody[];
  activated: ActivateVersionBody[];
  backToDefault: string[];
  archived: string[];
  renamed: RenamePromptBody[];
}

// The prompts the API holds for a test: the library and each prompt by its id.
interface Held {
  library: PromptLibraryView;
  prompts: Map<string, PromptView>;
}

const NEW_ID = 'prompt-new';

// When the Default instructions a prompt was made from were first seen.
const FIRST_SEEN_AT = '2026-11-12T10:00:00.000Z';

// An actor's part changed by a write, the other actors kept.
const withPart = (library: PromptLibraryView, part: ActorPromptsView): PromptLibraryView => ({
  actors: library.actors.map((actor) => (actor.actorType === part.actorType ? part : actor)),
});

const partOf = (held: Held, actorType: string): ActorPromptsView =>
  held.library.actors.find((actor) => actor.actorType === actorType) ?? held.library.actors[0];

// The API as the Library calls it, answering each write as it would: a prompt created joins its
// actor's library, an activation and a deactivation change what runs, an archive of the prompt that
// runs is refused. Every body is kept.
const answering = (start: PromptLibraryView, prompts: PromptView[] = []): Sent => {
  const sent: Sent = { created: [], activated: [], backToDefault: [], archived: [], renamed: [] };
  const held: Held = {
    library: start,
    prompts: new Map(prompts.map((prompt) => [prompt.id, prompt])),
  };
  server.use(
    http.get(apiUrl('/prompts'), () => HttpResponse.json(held.library)),
    http.put(apiUrl('/prompts/active/:actorType'), async ({ params, request }) => {
      const body = (await request.json()) as ActivateVersionBody;
      sent.activated.push(body);
      const part = partOf(held, String(params.actorType));
      const prompt = Array.from(held.prompts.values()).find((one) =>
        one.versions.some((version) => version.id === body.versionId),
      );
      const version = prompt?.versions.find((one) => one.id === body.versionId);
      if (prompt === undefined || version === undefined) {
        return refusal(404, { code: 'VERSION_NOT_FOUND', message: 'No such version.' });
      }
      held.library = withPart(
        held.library,
        actorPrompts(part.actorType, part.prompts, {
          promptId: prompt.id,
          versionId: version.id,
          number: version.number,
          name: prompt.name,
        }),
      );
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl('/prompts/active/:actorType'), ({ params }) => {
      sent.backToDefault.push(String(params.actorType));
      const part = partOf(held, String(params.actorType));
      held.library = withPart(held.library, actorPrompts(part.actorType, part.prompts, null));
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl('/prompts'), async ({ request }) => {
      const body = (await request.json()) as CreatePromptBody;
      sent.created.push(body);
      const summary = promptSummary(NEW_ID, body.name, null);
      const part = partOf(held, body.actorType);
      held.library = withPart(
        held.library,
        actorPrompts(part.actorType, part.prompts.concat(summary), part.active),
      );
      const created = promptView(body.actorType, summary);
      held.prompts.set(NEW_ID, created);
      return HttpResponse.json(created);
    }),
    http.get(apiUrl('/prompts/:id'), ({ params }) => {
      const prompt = held.prompts.get(String(params.id));
      if (prompt === undefined) {
        return refusal(404, { code: 'PROMPT_NOT_FOUND', message: 'You have no such prompt.' });
      }
      return HttpResponse.json(prompt);
    }),
    http.patch(apiUrl('/prompts/:id'), async ({ params, request }) => {
      const body = (await request.json()) as RenamePromptBody;
      sent.renamed.push(body);
      const id = String(params.id);
      held.library = {
        actors: held.library.actors.map((part) =>
          actorPrompts(
            part.actorType,
            part.prompts.map((prompt) =>
              prompt.id === id
                ? promptSummary(prompt.id, body.name, prompt.latestVersion, prompt.fromFirstVersion)
                : prompt,
            ),
            part.active,
          ),
        ),
      };
      return HttpResponse.json(held.prompts.get(id));
    }),
    // The API refuses to archive the prompt that runs, whatever the page believed.
    http.delete(apiUrl('/prompts/:id'), ({ params }) => {
      const id = String(params.id);
      sent.archived.push(id);
      return refusal(409, {
        code: 'PROMPT_IS_ACTIVE',
        message: `Custom prompt ${id} holds the active version.`,
      });
    }),
    http.get(apiUrl('/prompt-revisions/:hash'), () =>
      HttpResponse.json({
        actorType: 'resolver',
        part: 'instructions',
        text: DEFAULT_INSTRUCTIONS.resolver,
        firstSeenAt: FIRST_SEEN_AT,
      }),
    ),
  );
  return sent;
};

// A page of the feature, as the frame renders it: its descriptor, given the URL's parameters.
const Shown = ({ page }: { page: PageDescriptor }) => page.render(useParams());

const openLibrary = (route: string) =>
  renderRoutes(
    [
      { path: PROMPTS_ACTOR_ROUTE, element: <Shown page={PROMPTS_ACTOR_PAGE} /> },
      { path: PROMPT_ROUTE, element: <Shown page={PROMPT_PAGE} /> },
    ],
    route,
    meView(),
  );

// The main pane, once the library is read: the actor's name is its one h1.
const mainPane = async (actor: string): Promise<HTMLElement> => {
  await screen.findByRole('region', { name: 'Runs now' });
  const title = screen.getByRole('heading', { name: actor, level: 1 });
  const pane = title.closest<HTMLElement>('header')?.parentElement;
  if (!pane) {
    throw new Error('No pane around the title');
  }
  return pane;
};

// The detail pane, a sheet in jsdom's window (under WIDE_PANES): opened from the header.
const openDetails = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  const pane = await mainPane('Resolver');
  await user.click(within(pane).getByRole('button', { name: 'Details' }));
  return screen.findByRole('dialog', { name: 'Prompt' });
};

const runsNow = (pane: HTMLElement): HTMLElement =>
  within(pane).getByRole('region', { name: 'Runs now' });

// Waits for as many animation frames as given to be drawn.
const framesDrawn = (frames: number): Promise<void> =>
  frames === 0
    ? Promise.resolve()
    : new Promise((drawn) => requestAnimationFrame(() => drawn(framesDrawn(frames - 1))));

describe('the Prompt Library: what runs, the member’s Custom prompts, the Default prompt', () => {
  test('Given the Resolver with no Custom prompt, when its Library opens, then the Default prompt runs, the empty state offers both starts, and the detail shows the Default prompt — Core instructions behind their row, the Default instructions as a document or as their Source, and their revision', async () => {
    answering(libraryView());
    openLibrary('/prompts/resolver');
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    within(runsNow(pane)).getByText('Default prompt');
    within(pane).getByText('0 Custom prompts');
    within(pane).getByText(/No Custom prompt of the Resolver yet/);
    within(pane).getByRole('button', { name: 'Customize default' });
    within(pane).getByRole('button', { name: 'Start from scratch' });

    const details = await openDetails(user);
    within(details).getByRole('heading', { name: 'Default prompt of the Resolver' });
    within(details).getByText(/Always sent first, never edited\./);
    expect(within(details).queryByText(/Core line 1\./)).toBeNull();
    await user.click(within(details).getByRole('button', { name: 'View core instructions' }));
    within(details).getByText(/Core line 8\./);
    await user.click(within(details).getByRole('button', { name: 'Source' }));
    within(details).getByText(DEFAULT_INSTRUCTIONS.resolver);
    within(details).getByText('revision 3f9a2c1');
  });

  test('Given no Custom prompt, when Customize default is pressed, then a prompt named after the actor is made from the default and opened in the Prompt Studio', async () => {
    const sent = answering(libraryView());
    const { router } = openLibrary('/prompts/resolver');
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    await user.click(within(pane).getByRole('button', { name: 'Customize default' }));

    expect(await screen.findByRole('textbox', { name: 'Text of Resolver prompt' })).toBeTruthy();
    expect(sent.created).toEqual([
      { actorType: 'resolver', name: 'Resolver prompt', from: { kind: 'default' } },
    ]);
    expect(router.state.location.pathname).toBe(pageInTenant(`/prompts/resolver/${NEW_ID}`));
  });

  test('Given a prompt with three versions, when one is activated from its detail and confirmed, then it is sent, the row says Active and Runs now names it; Back to the default, confirmed, says none runs', async () => {
    const sent = answering(libraryView(actorPrompts('resolver', [CAREFUL, FAST])), [
      promptView('resolver', CAREFUL, '3f9a2c1'.padEnd(64, '0')),
    ]);
    openLibrary(`/prompts/resolver?prompt=${CAREFUL.id}`);
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    // Newest first.
    expect(
      within(pane)
        .getAllByRole('listitem')
        .map((row) => row.getAttribute('aria-label')),
    ).toEqual(['Fast fixes', 'Careful resolver']);
    const details = await openDetails(user);
    await within(details).findByText(`From the Default instructions of ${date(FIRST_SEEN_AT)}`);
    within(details).getByText('Change 3');
    await user.click(within(details).getByRole('button', { name: 'Activate…' }));
    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Version 3 · Change 3', 'Version 2 · Change 2', 'Version 1']);
    await user.click(within(menu).getByRole('menuitem', { name: 'Version 3 · Change 3' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Activate version 3 of Careful resolver?',
    });
    within(confirm).getByText(/instead of the Default prompt/);
    await user.click(within(confirm).getByRole('button', { name: 'Activate version 3' }));
    // The version that runs is checked in the detail; the sheet closed, the main pane says so too.
    await within(details).findByText('Active');
    await user.keyboard('{Escape}');

    expect(await within(runsNow(pane)).findByText('Careful resolver, version 3')).toBeTruthy();
    expect(sent.activated).toEqual([{ versionId: `${CAREFUL.id}-v3` }]);
    within(within(pane).getByRole('listitem', { name: 'Careful resolver' })).getByText('Active');
    expect(
      within(within(pane).getByRole('listitem', { name: 'Fast fixes' })).queryByText('Active'),
    ).toBeNull();

    await user.click(within(runsNow(pane)).getByRole('button', { name: 'Back to the default' }));
    const back = await screen.findByRole('alertdialog', { name: 'Go back to the Default prompt?' });
    within(back).getByText(/Careful resolver and its versions stay in your library/);
    await user.click(within(back).getByRole('button', { name: 'Go back to the default' }));

    expect(await within(runsNow(pane)).findByText('Default prompt')).toBeTruthy();
    expect(sent.backToDefault).toEqual(['resolver']);
    expect(within(pane).queryByText('Active')).toBeNull();
  });

  test('Given the prompt that runs, when its menu opens, then Archive is refused with its reason; and when the page believed it did not run, the API’s refusal is said under its row', async () => {
    const sent = answering(
      libraryView(actorPrompts('resolver', [CAREFUL, FAST], activeVersion(CAREFUL, 3))),
      [promptView('resolver', CAREFUL), promptView('resolver', FAST)],
    );
    openLibrary('/prompts/resolver');
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    const careful = within(pane).getByRole('listitem', { name: 'Careful resolver' });
    await user.click(
      within(careful).getByRole('button', { name: 'More actions for Careful resolver' }),
    );
    const menu = await screen.findByRole('menu');
    const archive = within(menu).getByRole('menuitem', { name: /^Archive/ });
    expect(archive.getAttribute('aria-disabled')).toBe('true');
    within(archive).getByText('Go back to the default or activate another prompt first');
    await user.keyboard('{Escape}');

    // Fast fixes looks archivable; the API says another tab made it run.
    const fast = within(pane).getByRole('listitem', { name: 'Fast fixes' });
    await user.click(within(fast).getByRole('button', { name: 'More actions for Fast fixes' }));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Archive' }),
    );
    const confirm = await screen.findByRole('alertdialog', { name: 'Archive Fast fixes?' });
    await user.click(within(confirm).getByRole('button', { name: 'Archive' }));

    expect(
      await within(fast).findByText(
        'This prompt holds the version that runs. Go back to the default or activate another prompt first.',
      ),
    ).toBeTruthy();
    expect(sent.archived).toEqual([FAST.id]);
  });

  test('Given a prompt chosen in the URL that the library no longer lists — archived from another tab —, when the Library opens, then the detail is the Default prompt, not the archived one', async () => {
    answering(libraryView(actorPrompts('resolver', [CAREFUL], activeVersion(CAREFUL, 3))), [
      promptView('resolver', CAREFUL),
      promptView('resolver', FAST),
    ]);
    openLibrary(`/prompts/resolver?prompt=${FAST.id}`);
    const user = userEvent.setup();

    await mainPane('Resolver');
    const details = await openDetails(user);
    within(details).getByRole('heading', { name: 'Default prompt of the Resolver' });
    expect(within(details).queryByRole('button', { name: 'Open in the Studio' })).toBeNull();
  });

  test('Given the chosen prompt, when it is archived and the library read again no longer lists it, then the detail is the Default prompt and the URL chooses none', async () => {
    answering(libraryView(actorPrompts('resolver', [CAREFUL, FAST], activeVersion(CAREFUL, 3))), [
      promptView('resolver', CAREFUL),
      promptView('resolver', FAST),
    ]);
    // Archived: Fast fixes leaves the library the page reads again, before the write is answered.
    let archived = false;
    server.use(
      http.get(apiUrl('/prompts'), () =>
        HttpResponse.json(
          libraryView(
            actorPrompts(
              'resolver',
              archived ? [CAREFUL] : [CAREFUL, FAST],
              activeVersion(CAREFUL, 3),
            ),
          ),
        ),
      ),
      http.delete(apiUrl('/prompts/:id'), () => {
        archived = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = openLibrary(`/prompts/resolver?prompt=${FAST.id}`);
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    const fast = within(pane).getByRole('listitem', { name: 'Fast fixes' });
    await user.click(within(fast).getByRole('button', { name: 'More actions for Fast fixes' }));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Archive' }),
    );
    const confirm = await screen.findByRole('alertdialog', { name: 'Archive Fast fixes?' });
    await user.click(within(confirm).getByRole('button', { name: 'Archive' }));

    await waitFor(() =>
      expect(within(pane).queryByRole('listitem', { name: 'Fast fixes' })).toBeNull(),
    );
    await waitFor(() => expect(router.state.location.search).toBe(''));
    const details = await openDetails(user);
    within(details).getByRole('heading', { name: 'Default prompt of the Resolver' });
  });

  test('Given a first version’s prompt, migrated, when the Library shows it, then its row asks for a review and its detail explains why', async () => {
    answering(libraryView(actorPrompts('resolver', [MIGRATED])), [
      promptView('resolver', MIGRATED),
    ]);
    openLibrary(`/prompts/resolver?prompt=${MIGRATED.id}`);
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    within(within(pane).getByRole('listitem', { name: MIGRATED.name })).getByText(
      'Review before activating',
    );
    const details = await openDetails(user);
    await within(details).findByText('This prompt is your first version’s');
    within(details).getByText(/It repeats the protocol that is now in the Core instructions/);
  });

  test('Given a prompt, when it is renamed in its row, then Enter sends the new name, and an empty one is refused before anything is sent', async () => {
    const sent = answering(libraryView(actorPrompts('resolver', [FAST])), [
      promptView('resolver', FAST),
    ]);
    openLibrary('/prompts/resolver');
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    const row = within(pane).getByRole('listitem', { name: 'Fast fixes' });
    await user.click(within(row).getByRole('button', { name: 'More actions for Fast fixes' }));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Rename' }),
    );
    const name = await within(row).findByRole('textbox', { name: 'Name of Fast fixes' });
    await user.clear(name);
    await user.keyboard('{Enter}');
    within(row).getByText('Name the prompt.');
    // The field keeps its hint, and the refusal is read after it.
    const notes = (name.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(notes).toEqual(['Enter saves, Escape cancels.', 'Name the prompt.']);
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(sent.renamed).toEqual([]);

    await user.type(name, 'Quick fixes{Enter}');
    expect(await within(pane).findByRole('listitem', { name: 'Quick fixes' })).toBeTruthy();
    expect(sent.renamed).toEqual([{ name: 'Quick fixes' }]);
  });

  test('Given a rename on its way, when its form is submitted again, then nothing more is sent and the field keeps the focus (D230)', async () => {
    answering(libraryView(actorPrompts('resolver', [FAST])), [promptView('resolver', FAST)]);
    const held = Promise.withResolvers<void>();
    const renamed: RenamePromptBody[] = [];
    server.use(
      http.patch(apiUrl('/prompts/:id'), async ({ request }) => {
        renamed.push((await request.json()) as RenamePromptBody);
        await held.promise;
        return HttpResponse.json(promptView('resolver', FAST));
      }),
    );
    openLibrary('/prompts/resolver');
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    const row = within(pane).getByRole('listitem', { name: 'Fast fixes' });
    await user.click(within(row).getByRole('button', { name: 'More actions for Fast fixes' }));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Rename' }),
    );
    const name = await within(row).findByRole('textbox', { name: 'Name of Fast fixes' });
    await user.clear(name);
    await user.type(name, 'Quick fixes{Enter}');
    await waitFor(() => expect(name.getAttribute('aria-busy')).toBe('true'));
    // The frames a second send is held for are drawn: past them, only the field's busy refuses it.
    await framesDrawn(HELD_FRAMES);
    // The browser submits on Enter from a read-only field; jsdom's keyboard does not, so the submit is
    // fired as the browser would.
    fireEvent.submit(name);

    expect(document.activeElement).toBe(name);
    held.resolve();
    await waitFor(() => expect(name.isConnected).toBe(false));
    expect(renamed).toEqual([{ name: 'Quick fixes' }]);
  });

  test('Given a prompt with versions, when New prompt › Start from one of your versions… is chosen, then the dialog opens on A version, refuses none chosen, sends the version chosen and opens the new prompt in the Studio', async () => {
    const sent = answering(libraryView(actorPrompts('resolver', [CAREFUL])), [
      promptView('resolver', CAREFUL),
    ]);
    openLibrary('/prompts/resolver');
    const user = userEvent.setup();

    const pane = await mainPane('Resolver');
    await user.click(within(pane).getByRole('button', { name: 'New prompt' }));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', {
        name: /^Start from one of your versions…/,
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'New prompt of the Resolver' });
    expect(within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe(
      'Resolver prompt',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    within(dialog).getByText('Choose a version to start from.');
    expect(sent.created).toEqual([]);

    const version = within(dialog).getByRole('combobox', { name: 'Version' });
    await within(dialog).findByRole('option', { name: 'Careful resolver · version 2' });
    await user.selectOptions(version, 'Careful resolver · version 2');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('textbox', { name: 'Text of Resolver prompt' })).toBeTruthy();
    expect(sent.created).toEqual([
      {
        actorType: 'resolver',
        name: 'Resolver prompt',
        from: { kind: 'version', versionId: `${CAREFUL.id}-v2` },
      },
    ]);
  });

  test('Given prompts that cannot be read, when the Library opens, then it says the Default prompt still runs, and Try again reads them', async () => {
    const state = { refused: true };
    server.use(
      http.get(apiUrl('/prompts'), () =>
        state.refused
          ? refusal(500, { code: 'INTERNAL_ERROR', message: 'The prompts could not be read.' })
          : HttpResponse.json(libraryView()),
      ),
    );
    openLibrary('/prompts/planner');
    const user = userEvent.setup();

    await screen.findByText('Your prompts could not be read. The Default prompt still runs.');
    state.refused = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    const pane = await mainPane('Planner');
    within(runsNow(pane)).getByText('Default prompt');
  });

  test('Given an actor that does not exist, when its Library is opened, then nothing of the Library is shown', () => {
    answering(libraryView());
    openLibrary('/prompts/reviewer');

    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});

describe('the actors in the sidebar', () => {
  test('Given the Resolver on a version and the others on their Default prompt, when Prompts is open, then the four actors are listed in order, each with what it runs, the one shown marked', async () => {
    answering(libraryView(actorPrompts('resolver', [CAREFUL], activeVersion(CAREFUL, 3))));
    renderRoutes(
      [
        {
          path: '*',
          element: (
            <SidebarProvider>
              <PromptsActorList />
            </SidebarProvider>
          ),
        },
      ],
      '/prompts/resolver',
      meView(),
    );

    const list = await screen.findByRole('navigation', { name: 'Agents' });
    await within(list).findByText('Careful resolver · v3');
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      Array.of<ActorType>('triage', 'resolver', 'planner', 'publisher').map((actor) =>
        pageInTenant(`/prompts/${actor}`),
      ),
    );
    expect(links[1]?.getAttribute('aria-current')).toBe('page');
    expect(within(list).getAllByText('Default prompt')).toHaveLength(3);
  });
});

describe('the rules of the Library', () => {
  const summaries: PromptSummary[] = [CAREFUL, FAST];

  test('Given prompts named after the actor, then a new one takes the first name free', () => {
    expect(newPromptNameOf('resolver', [])).toBe('Resolver prompt');
    expect(
      newPromptNameOf('resolver', [
        promptSummary('a', 'Resolver prompt', null),
        promptSummary('b', 'Resolver prompt 2', null),
      ]),
    ).toBe('Resolver prompt 3');
  });

  test('Given the API’s order, oldest first, then the Library lists the newest first, and a prompt’s last five versions newest first', () => {
    expect(promptsShownOf(summaries).map((prompt) => prompt.id)).toEqual([FAST.id, CAREFUL.id]);
    const seven = promptView('resolver', promptSummary('p', 'Seven', 7)).versions;
    expect(recentVersionsOf(seven).map((version) => version.number)).toEqual([7, 6, 5, 4, 3]);
  });

  test('Given the prompt that runs, then Activate offers its other versions, newest first; any other prompt, all of them', () => {
    const careful = promptView('resolver', CAREFUL);
    expect(
      activateChoicesOf(careful, activeVersion(CAREFUL, 2)).map((version) => version.number),
    ).toEqual([3, 1]);
    expect(
      activateChoicesOf(careful, activeVersion(FAST, 1)).map((version) => version.number),
    ).toEqual([3, 2, 1]);
  });
});
