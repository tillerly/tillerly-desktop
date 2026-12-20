import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { PROMPTS_PATH, promptsActorPath } from '@/lib/pages/paths/prompts';
import { actorPrompts, libraryView, promptSummary } from '@/mocks/fixtures/prompts';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { menuHeadingsOf, openListMenu } from '@/test/list-menu';
import { pageInTenant } from '@/test/render';
import { PromptsListMenu } from './PromptsListMenu';

// Prompts' list in a menu, the sidebar collapsed to its icons (D218): the four agents in the API's
// order, each a link to its Prompt Library, what its sessions run under its name; their names alone
// when the library cannot be read, as the list says it.

const AGENTS = ['Triage', 'Resolver', 'Planner', 'Publisher'];

// The resolver's sessions run version 3 of Careful resolver; the others their Default prompt.
const LIBRARY = libraryView(
  actorPrompts('resolver', [promptSummary('prompt-careful', 'Careful resolver', 3)], {
    promptId: 'prompt-careful',
    versionId: 'prompt-careful-v3',
    number: 3,
    name: 'Careful resolver',
  }),
);

const openMenu = () =>
  openListMenu({ menu: <PromptsListMenu />, trigger: 'Prompts list', route: PROMPTS_PATH });

describe('PromptsListMenu', () => {
  test('Given the library, when the menu opens, then it lists the four agents under Agents, each a link to its Library with what its sessions run', async () => {
    server.use(get('/prompts', LIBRARY));
    const menu = await openMenu();

    const rows = await within(menu).findAllByRole('menuitem');
    expect(menuHeadingsOf(menu)).toEqual(['Agents']);
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(
      Array.of<ActorType>('triage', 'resolver', 'planner', 'publisher').map((actor) =>
        pageInTenant(promptsActorPath(actor)),
      ),
    );
    await within(rows[1] ?? menu).findByText('Careful resolver · v3');
    expect(within(rows[0] ?? menu).getByText('Default prompt')).toBeTruthy();
  });

  test('Given the library that cannot be read, when the menu opens, then the four agents are still there, by their names alone: they are the code’s', async () => {
    server.use(
      http.get(apiUrl('/prompts'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
    );
    const menu = await openMenu();

    const rows = await within(menu).findAllByRole('menuitem');
    expect(rows.map((row) => row.textContent)).toEqual(AGENTS);
    expect(within(menu).queryByText('Default prompt')).toBeNull();
  });
});
