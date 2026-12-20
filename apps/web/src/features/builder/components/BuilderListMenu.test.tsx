import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { BUILDER_PATH, BUILDER_START_PATH, builderTicketPath } from '@/lib/pages/paths/builder';
import { builderTicket, steps } from '@/mocks/fixtures/builder';
import { apiUrl } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { menuHeadingsOf, openListMenu } from '@/test/list-menu';
import { pageInTenant } from '@/test/render';
import { VISIBLE_ROWS } from '../ticket-groups';
import { BuilderListMenu } from './BuilderListMenu';

// The Builder's list in a menu, the sidebar collapsed to its icons (D218): the Builder tickets of the
// status the URL asks for in the list's groups, every row of a group — none folded under "N more" —,
// each a link to its ticket's page keeping the status shown; its empty and error sentences; Start
// Workflow at its foot.

// A ticket a resolver works on.
const working = (index: number): BuilderTicketView =>
  builderTicket({ id: `bt-${index}`, key: `PAYX-${index}`, summary: `Working ${index}` });

// A ticket whose resolver asks the member.
const NEEDS_YOU = builderTicket({
  id: 'bt-9',
  key: 'PAYX-9',
  summary: 'Answer the resolver',
  currentStep: 'resolve',
  steps: steps({ plan: 'done', publish: 'done', resolve: 'needs_you' }),
});

// The Builder tickets of each status: those given for the one the test names, none for the others.
const answering = (status: string, list: BuilderTicketView[]) =>
  server.use(
    http.get(apiUrl('/builder-tickets'), ({ request }) =>
      HttpResponse.json(new URL(request.url).searchParams.get('status') === status ? list : []),
    ),
  );

const openMenu = (route = BUILDER_PATH) =>
  openListMenu({ menu: <BuilderListMenu />, trigger: 'Builder list', route });

describe('BuilderListMenu', () => {
  test('Given one ticket that needs the member and more working than a group shows, when the menu opens, then it lists them in their groups with how many each holds, every row a link to its ticket, then Start Workflow', async () => {
    const needsYou: BuilderTicketView[] = [NEEDS_YOU];
    answering(
      'active',
      needsYou.concat(Array.from({ length: VISIBLE_ROWS + 1 }, (_, index) => working(index + 1))),
    );
    const menu = await openMenu();

    const rows = await within(menu).findAllByRole('menuitem');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(
      ['bt-9', 'bt-1', 'bt-2', 'bt-3', 'bt-4']
        .map((id) => pageInTenant(builderTicketPath(id)))
        .concat(pageInTenant(BUILDER_START_PATH)),
    );
    expect(menuHeadingsOf(menu)).toEqual(['Builder tickets', 'Needs you1', 'Working4']);
    expect(within(menu).queryByText(/more$/)).toBeNull();
    expect(rows.at(-1)?.textContent).toBe('Start Workflow');
  });

  test('Given the done tickets shown, when one is opened from the menu, then its link keeps the status, so the list stays on the done ones', async () => {
    answering('done', [builderTicket({ status: 'done' })]);
    const menu = await openMenu(`${BUILDER_PATH}?status=done`);

    const row = await within(menu).findByRole('menuitem', { name: /PAYX-1423/ });
    expect(row.getAttribute('href')).toBe(
      `${pageInTenant(builderTicketPath('bt-1423'))}?status=done`,
    );
  });

  test('Given no ticket in the Builder, when the menu opens, then it says so in the list’s words, Start Workflow still offered', async () => {
    answering('active', []);
    const menu = await openMenu();

    const note = await within(menu).findByRole('menuitem', { name: 'Nothing in the Builder yet.' });
    expect(note.getAttribute('aria-disabled')).toBe('true');
    expect(within(menu).getByRole('menuitem', { name: 'Start Workflow' })).toBeTruthy();
  });

  test('Given the tickets that cannot be read, when the menu opens, then it says why, Start Workflow still offered', async () => {
    server.use(
      http.get(apiUrl('/builder-tickets'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
    );
    const menu = await openMenu();

    expect(await within(menu).findByRole('alert')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'Start Workflow' })).toBeTruthy();
  });
});
