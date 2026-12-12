import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { LIVE_MS } from '@/lib/query/cadences';
import { meView } from '@/mocks/fixtures/members';
import { planSummary } from '@/mocks/fixtures/plans';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage, pageInTenant } from '@/test/render';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { PlanList } from './components/PlanList';
import { PlansPage } from './PlansPage';
import type { Page as ApiPage } from '@tillerly/contracts/common/common.types';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

// /plans and the sidebar's list of plans against the API faked by MSW: /plans going to the first
// plan that needs the member, else the newest, else the form of a new one, and saying when the
// plans cannot be read; PlanList grouped Needs you, Planning, Implementing, Done, each row a link
// with one line of state, Load more reading the page after the last (D122), none said with New plan
// there, a failed refresh keeping the rows, nothing outside Plans.

const STALE = 'Could not refresh: what is shown may not be current.';
const INTERNAL_ERROR = { code: 'INTERNAL', message: 'Internal error' };

const PLANNER_TURN = {
  id: 'run-turn-7',
  actorType: 'planner' as const,
  status: 'running' as const,
  blockedReason: null,
  startedAt: '2026-10-01T09:00:00.000Z',
};

// A plan in each group of the sidebar, the newest first as the API answers them.
const DRAFTING = planSummary({
  id: 'plan-fees',
  title: 'Show the fee of each instalment on the summary',
  activeRun: PLANNER_TURN,
  tickets: { total: 0, published: 0, changed: 0, merged: 0 },
});

const ASKING = planSummary({ id: 'plan-refunds', openQuestions: 2 });

const IMPLEMENTING = planSummary({
  id: 'plan-csv',
  title: 'Export invoices as CSV',
  status: 'published',
  implementationRequestedAt: '2026-10-02T09:00:00.000Z',
  tickets: { total: 2, published: 2, changed: 0, merged: 1 },
});

const DONE = planSummary({
  id: 'plan-list',
  title: 'Invoice list redesign',
  status: 'published',
  implementationRequestedAt: '2026-09-20T09:00:00.000Z',
  tickets: { total: 4, published: 4, changed: 0, merged: 4 },
});

const PARTLY = planSummary({
  id: 'plan-currencies',
  title: 'Multi-currency invoices',
  status: 'publish_failed',
  tickets: { total: 4, published: 3, changed: 0, merged: 0 },
});

// One page of the plans, the last one unless a cursor follows it.
const pageOf = (
  items: PlanSummaryView[],
  next: string | null = null,
): ApiPage<PlanSummaryView> => ({ items, next });

const serve = (plans: PlanSummaryView[]) => server.use(get('/plans', pageOf(plans)));

// /plans, which opens a plan; the router says where it led.
const openPlans = () => renderPage(<PlansPage />, { route: '/plans', me: meView() });

// The sidebar's list at a plan's page, as the shell holds it.
const openList = (route = '/plans/plan-refunds') =>
  renderPage(
    <SidebarProvider>
      <PlanList />
    </SidebarProvider>,
    { route, me: meView() },
  );

const plansNav = () => screen.findByRole('navigation', { name: 'Plans' });

afterEach(() => {
  vi.useRealTimers();
});

describe('PlansPage (D146)', () => {
  test('Given plans, when /plans opens, then it goes to the first that needs the member, not the newest', async () => {
    serve([DRAFTING, ASKING]);

    const { router } = openPlans();

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(pageInTenant('/plans/plan-refunds')),
    );
  });

  test('Given no plan needing the member, when /plans opens, then it goes to the newest; with no plan, to the form of a new one', async () => {
    serve([IMPLEMENTING, DONE]);
    const { router, unmount } = openPlans();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(pageInTenant('/plans/plan-csv')),
    );
    unmount();

    serve([]);
    const empty = openPlans();
    await vi.waitFor(() =>
      expect(empty.router.state.location.pathname).toBe(pageInTenant('/plans/new')),
    );
  });

  test('Given the plans that cannot be read, when /plans opens, then it says what failed and goes nowhere', async () => {
    server.use(http.get(apiUrl('/plans'), () => refusal(500, INTERNAL_ERROR)));

    const { router } = openPlans();

    expect(await screen.findByText('Internal error')).toBeTruthy();
    expect(router.state.location.pathname).toBe(pageInTenant('/plans'));
  });
});

describe('PlanList, the plans in the sidebar', () => {
  test('Given a plan of each kind, when the list opens, then they are grouped Needs you, Planning, Implementing, Done, each row a link with one line of state', async () => {
    serve([DRAFTING, ASKING, IMPLEMENTING, DONE, PARTLY]);

    openList();
    const nav = await plansNav();

    const groups = await within(nav).findAllByRole('region');
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
      'Needs you',
      'Planning',
      'Implementing',
      'Done',
    ]);
    const [needsYou, planning, implementing, done] = groups;
    expect(
      within(needsYou)
        .getAllByRole('link')
        .map((row) => row.textContent),
    ).toEqual([
      'Show the refund status at checkout2 questions',
      'Multi-currency invoicesPartly published · 3 of 4',
    ]);
    expect(within(planning).getByRole('link').textContent).toBe(
      'Show the fee of each instalment on the summaryPlanner is drafting',
    );
    expect(within(implementing).getByRole('link').textContent).toBe(
      'Export invoices as CSV1 of 2 merged',
    );
    expect(within(done).getByRole('link').textContent).toBe('Invoice list redesign4 of 4 merged');
    expect(
      within(needsYou)
        .getByRole('link', { name: /^Show the refund status/ })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(within(nav).getByRole('link', { name: 'New plan' }).getAttribute('href')).toBe(
      pageInTenant('/plans/new'),
    );
  });

  test('Given more plans than one page, when Load more is pressed, then the page after the last plan shown is read and its plans come in their group (D122)', async () => {
    // given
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
    openList();
    const nav = await plansNav();
    await within(nav).findByRole('link', { name: /^Show the refund status/ });
    expect(within(nav).queryByRole('region', { name: 'Done' })).toBeNull();

    // when
    await userEvent.click(within(nav).getByRole('button', { name: 'Load more' }));

    // then
    expect(
      await within(await within(nav).findByRole('region', { name: 'Done' })).findByRole('link', {
        name: /^Invoice list redesign/,
      }),
    ).toBeTruthy();
    expect(asked).toContain(ASKING.id);
    expect(within(nav).queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  test('Given no plan, when the list opens, then it says so, and New plan is there', async () => {
    serve([]);

    openList('/plans/new');
    const nav = await plansNav();

    expect(await within(nav).findByText('No plan yet.')).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'New plan' })).toBeTruthy();
  });

  test('Given plans in the list, when a refresh fails, then they stay, with one line saying they may not be current', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serve([ASKING]);
    openList();
    const nav = await plansNav();
    await within(nav).findByRole('link', { name: /^Show the refund status/ });

    server.use(http.get(apiUrl('/plans'), () => refusal(500, INTERNAL_ERROR)));
    await vi.advanceTimersByTimeAsync(LIVE_MS);

    expect(await within(nav).findByText(STALE)).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /^Show the refund status/ })).toBeTruthy();
  });

  test('Given a page outside Plans, when the shell holds the list, then it shows nothing', () => {
    serve([ASKING]);

    openList('/work');

    expect(screen.queryByRole('navigation', { name: 'Plans' })).toBeNull();
  });
});
