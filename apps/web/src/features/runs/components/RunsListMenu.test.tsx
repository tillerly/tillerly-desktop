import type { Page } from '@tillerly/contracts/common/common.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import { within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { RUN_ROUTE, runPath } from '@/lib/pages/paths/runs';
import { runDetail, sessionView } from '@/mocks/fixtures/runs';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { openListMenu } from '@/test/list-menu';
import { pageInTenant } from '@/test/render';
import { RunsListMenu } from './RunsListMenu';

// The sessions beside the one shown in a menu, the sidebar collapsed to its icons (D218): those of
// its ticket under the list's heading, each a link to its page, the one shown marked; the list's
// own error when they cannot be read.

const SHOWN = runDetail('run-1', 'succeeded');

const BEFORE = sessionView({
  id: 'run-0',
  actorType: 'resolver',
  slot: 2,
  status: 'failed',
  targetTicketKey: 'PAYX-1423',
});

// On the session's page, whose work lights the Builder.
const openMenu = () =>
  openListMenu({
    menu: <RunsListMenu />,
    trigger: 'Builder list',
    route: runPath(SHOWN.id),
    path: RUN_ROUTE,
  });

describe('RunsListMenu', () => {
  test('Given a resolver’s session on a ticket and another before it, when the menu opens, then it lists the ticket’s sessions under its heading, each a link to its page, the one shown marked', async () => {
    server.use(
      get('/runs/run-1', SHOWN),
      http.get(apiUrl('/runs'), () =>
        HttpResponse.json<Page<RunView>>({ items: [SHOWN, BEFORE], next: null }),
      ),
    );
    const menu = await openMenu();

    const rows = await within(menu).findAllByRole('menuitem');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      pageInTenant(runPath('run-1')),
      pageInTenant(runPath('run-0')),
    ]);
    expect(rows[0]?.getAttribute('aria-current')).toBe('page');
    expect(rows[1]?.getAttribute('aria-current')).toBeNull();
    expect(within(menu).getByText('Sessions')).toBeTruthy();
    expect(within(menu).getByText('Sessions of PAYX-1423')).toBeTruthy();
  });

  test('Given the session shown that cannot be read, when the menu opens, then it says why under the list’s name, never a list’s place for ever', async () => {
    server.use(
      http.get(apiUrl('/runs/run-1'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
    );
    const menu = await openMenu();

    expect(await within(menu).findByRole('alert')).toBeTruthy();
    expect(within(menu).getByText('Sessions')).toBeTruthy();
    expect(within(menu).queryAllByRole('menuitem')).toHaveLength(0);
  });

  test('Given the sessions beside it that cannot be read, when the menu opens, then it says why', async () => {
    server.use(
      get('/runs/run-1', SHOWN),
      http.get(apiUrl('/runs'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
    );
    const menu = await openMenu();

    expect(await within(menu).findByRole('alert')).toBeTruthy();
  });
});
