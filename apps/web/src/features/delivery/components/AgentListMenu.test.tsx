import type { Page } from '@tillerly/contracts/common/common.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import { within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { WORK_PATH } from '@/lib/pages/paths/delivery';
import { ACTORS, humanAction } from '@/mocks/fixtures/delivery';
import { sessionView } from '@/mocks/fixtures/runs';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { menuHeadingsOf, openListMenu } from '@/test/list-menu';
import { pageInTenant } from '@/test/render';
import { AgentListMenu } from './AgentListMenu';

// Work's list in a menu, the sidebar collapsed to its icons (D218): the Agents, one row per slot of the
// member's Runner — a link to its session or to what it asks, a free one its words alone, no link —;
// why they cannot be read.

const RESOLVER_AT_WORK = sessionView({
  id: 'run-143',
  actorType: 'resolver',
  slot: 1,
  status: 'running',
  targetTicketKey: 'PAYX-1450',
  startedAt: '2026-10-01T09:48:00.000Z',
});

// The resolver of slot 2 asks the member to paste a reply.
const REPLY = humanAction({
  id: 'ha-reply',
  message: 'Paste the reply to 3 comments\nRound the last instalment down: done in 4be21c7.',
  slot: 2,
  ticketKey: 'PAYX-1439',
  createdAt: '2026-10-01T07:55:00.000Z',
});

const pageOf = <T,>(items: T[]): Page<T> => ({ items, next: null });

// The member's sessions running, none queued; the open human actions.
const answering = (running: RunView[], open: HumanActionView[]) =>
  server.use(
    get('/actors', ACTORS),
    http.get(apiUrl('/runs'), ({ request }) =>
      HttpResponse.json(
        pageOf(new URL(request.url).searchParams.get('status') === 'running' ? running : []),
      ),
    ),
    http.get(apiUrl('/human-actions'), () => HttpResponse.json(pageOf(open))),
  );

const openMenu = () =>
  openListMenu({ menu: <AgentListMenu />, trigger: 'Work list', route: WORK_PATH });

describe('AgentListMenu', () => {
  test('Given a session running and a question asked, when the menu opens, then each busy slot is a link to its session or its question, and a free slot says Free with no link', async () => {
    answering([RESOLVER_AT_WORK], [REPLY]);
    const menu = await openMenu();

    await within(menu).findByRole('menuitem', { name: /^Resolver 1/ });
    const rows = within(menu).getAllByRole('menuitem');
    expect(menuHeadingsOf(menu)).toEqual(['Agents']);
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      pageInTenant('/runs/run-143'),
      pageInTenant('/work/ha-reply'),
      null,
      null,
      null,
    ]);
    expect(rows.at(0)?.textContent).toMatch(/^Resolver 1PAYX-1450 · /);
    expect(rows.at(1)?.textContent).toBe('Resolver 2Waits for you');
    // The free slots: items the arrows reach and a screen reader reads, disabled, leading nowhere.
    expect(rows.slice(2).map((row) => row.textContent)).toEqual([
      'Resolver 3Free',
      'PlannerFree',
      'TriageFree',
    ]);
    expect(rows.slice(2).map((row) => row.getAttribute('aria-disabled'))).toEqual([
      'true',
      'true',
      'true',
    ]);
  });

  test('Given the agents that cannot be read, when the menu opens, then it says why', async () => {
    server.use(
      http.get(apiUrl('/actors'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
      http.get(apiUrl('/runs'), () => HttpResponse.json(pageOf([]))),
      http.get(apiUrl('/human-actions'), () => HttpResponse.json(pageOf([]))),
    );
    const menu = await openMenu();

    expect(await within(menu).findByRole('alert')).toBeTruthy();
    expect(within(menu).queryAllByRole('menuitem')).toHaveLength(0);
  });
});
