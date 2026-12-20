import type { Page as ApiPage } from '@tillerly/contracts/common/common.types';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { NEW_PLAN_PATH, PLANS_PATH, planPath } from '@/lib/pages/paths/plans';
import { planSummary } from '@/mocks/fixtures/plans';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { menuHeadingsOf, openListMenu } from '@/test/list-menu';
import { pageInTenant } from '@/test/render';
import { PlansListMenu } from './PlansListMenu';

// Plans' list in a menu, the sidebar collapsed to its icons (D218): the plans in the list's groups,
// each a link to its plan's page; Load more reading the page after the last plan, the menu staying
// open; its empty and error sentences; New plan at its foot.

// A plan whose planner asks the member.
const ASKING = planSummary({ id: 'plan-refunds', openQuestions: 2 });

// A plan whose tickets are all merged.
const DONE = planSummary({
  id: 'plan-list',
  title: 'Invoice list redesign',
  status: 'published',
  implementationRequestedAt: '2026-09-20T09:00:00.000Z',
  tickets: { total: 4, published: 4, changed: 0, merged: 4 },
});

// One page of the plans, the last one unless a cursor follows it.
const pageOf = (
  items: PlanSummaryView[],
  next: string | null = null,
): ApiPage<PlanSummaryView> => ({
  items,
  next,
});

const openMenu = () =>
  openListMenu({ menu: <PlansListMenu />, trigger: 'Plans list', route: PLANS_PATH });

describe('PlansListMenu', () => {
  test('Given more plans than one page, when the menu opens and Load more is chosen, then the page after the last plan is read and its plans come in their group, the menu still open; New plan at the foot', async () => {
    const asked: (string | null)[] = [];
    server.use(
      http.get(apiUrl('/plans'), ({ request }) => {
        const before = new URL(request.url).searchParams.get('before');
        asked.push(before);
        return HttpResponse.json(
          before === ASKING.id ? pageOf([DONE]) : pageOf([ASKING], ASKING.id),
        );
      }),
    );
    const menu = await openMenu();

    const first = await within(menu).findByRole('menuitem', { name: /^Show the refund status/ });
    expect(first.getAttribute('href')).toBe(pageInTenant(planPath(ASKING.id)));
    expect(menuHeadingsOf(menu)).toEqual(['Plans', 'Needs you1']);
    expect(within(menu).getByRole('menuitem', { name: 'New plan' }).getAttribute('href')).toBe(
      pageInTenant(NEW_PLAN_PATH),
    );

    await userEvent.setup().click(within(menu).getByRole('menuitem', { name: 'Load more' }));

    const done = await within(menu).findByRole('menuitem', { name: /^Invoice list redesign/ });
    expect(done.getAttribute('href')).toBe(pageInTenant(planPath(DONE.id)));
    expect(menuHeadingsOf(menu)).toEqual(['Plans', 'Needs you1', 'Done1']);
    expect(asked).toContain(ASKING.id);
    expect(screen.getByRole('menu', { name: 'Plans list' })).toBe(menu);
    await waitFor(() =>
      expect(within(menu).queryByRole('menuitem', { name: 'Load more' })).toBeNull(),
    );
  });

  test('Given no plan, when the menu opens, then it says so in the list’s words, New plan still offered', async () => {
    server.use(get('/plans', pageOf([])));
    const menu = await openMenu();

    expect(await within(menu).findByText('No plan yet.')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'New plan' })).toBeTruthy();
  });

  test('Given the plans that cannot be read, when the menu opens, then it says why, New plan still offered', async () => {
    server.use(
      http.get(apiUrl('/plans'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
    );
    const menu = await openMenu();

    expect(await within(menu).findByRole('alert')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'New plan' })).toBeTruthy();
  });
});
