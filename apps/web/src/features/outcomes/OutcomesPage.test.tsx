import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { meView } from '@/mocks/fixtures/members';
import { figuresOf, outcomesView } from '@/mocks/fixtures/outcomes';
import { developmentTeam } from '@/mocks/fixtures/teams';
import { server } from '@/mocks/server';
import { renderPage, pageInTenant } from '@/test/render';
import { OutcomesPage } from './OutcomesPage';
import { OUTCOMES_PATH } from '@/lib/pages/paths/outcomes';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

// The Outcomes page over a faked API (D149): the last 30 days by day in the viewer's time zone at
// first, a tile, the table and the previous period chosen, an organization's teams as rows opening
// their scope, a quiet period offering longer ones, the API's refusal said, and a year of days read
// by month with Day disabled.

// Thursday 19 November 2026, 11:00 in Rome, the zone the tests are pinned to.
const NOW = new Date('2026-11-19T10:00:00Z');

// The API answers the view given, and every query it was asked is kept, as the page sent it.
const answering = (view: OutcomesView) => {
  const asked: URLSearchParams[] = [];
  server.use(
    get('/me', meView({ role: 'admin' })),
    get('/teams', [developmentTeam]),
    http.get(apiUrl('/outcomes'), ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      return HttpResponse.json(view);
    }),
  );
  return asked;
};

const openAt = (route = OUTCOMES_PATH) =>
  renderPage(<OutcomesPage />, { route, me: meView({ role: 'admin' }) });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Outcomes (D149)', () => {
  test('Given a member who opens Outcomes, when it shows, then their last 30 days by day in their time zone, each figure with its change, and Spent on the chart', async () => {
    const asked = answering(outcomesView());
    openAt();

    const tiles = await screen.findByRole('group', { name: 'Figures over the period' });
    const spent = within(tiles).getByRole('button', { name: /Spent/ });
    expect(spent.getAttribute('aria-pressed')).toBe('true');
    expect(spent.textContent).toContain('$80.00');
    expect(spent.textContent).toContain('Up 60%');
    expect(spent.textContent).not.toContain('better');
    expect(
      within(tiles).getByRole('button', { name: /Cost per merged ticket/ }).textContent,
    ).toContain('Down 20% · better');
    expect(screen.getByRole('heading', { name: 'Spent, by day' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Period' }).textContent).toContain('Last 30 days');
    expect(Object.fromEntries(asked[0] ?? [])).toEqual({
      scope: 'member',
      from: '2026-10-21',
      to: '2026-11-19',
      bucket: 'day',
      tz: 'Europe/Rome',
    });
  });

  test("Given a person's own tenant, when Outcomes opens, then their own figures show, the teams are never asked for, and there is no Whose figures to choose (D174)", async () => {
    answering(outcomesView());
    let teamsAsked = 0;
    server.use(
      http.get(apiUrl('/teams'), () => {
        teamsAsked += 1;
        return HttpResponse.json([developmentTeam]);
      }),
    );
    renderPage(<OutcomesPage />, {
      route: '/t/tenant-ada/outcomes',
      path: '/t/:tenantId/outcomes',
      me: meView({ role: 'admin' }),
    });

    await screen.findByRole('group', { name: 'Figures over the period' });
    expect(screen.queryByRole('combobox', { name: 'Whose figures' })).toBeNull();
    expect(teamsAsked).toBe(0);
  });

  test('Given an organization admin, when Outcomes opens, then Whose figures offers the organization and its teams', async () => {
    answering(outcomesView());
    openAt();

    const scope = await screen.findByRole('combobox', { name: 'Whose figures' });
    await within(scope).findByRole('option', { name: 'Development' });
    expect(
      within(scope)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Me', 'Acme', 'Development']);
  });

  test('Given the figures, when the member picks a tile, the table and the previous period, then the chart’s figure changes and its points read as rows', async () => {
    answering(outcomesView());
    const { router } = openAt();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(await screen.findByRole('button', { name: /Merged through the Builder/ }));
    expect(
      await screen.findByRole('heading', { name: 'Merged through the Builder, by day' }),
    ).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'Table' }));
    await user.click(screen.getByRole('switch', { name: 'Previous period' }));

    const rows = await screen.findAllByRole('row');
    expect(rows[1].textContent).toContain('18 Nov42');
    expect(router.state.location.search).toContain('metric=merged');
    expect(router.state.location.search).toContain('view=table');
    expect(router.state.location.search).toContain('previous=1');
  });

  test('Given an organization admin, when the organization is read, then its teams are its rows, each opening its team over the same days', async () => {
    answering(
      outcomesView({
        subject: { kind: 'organization', id: 'org-acme', name: null },
        breakdown: [
          {
            subject: { kind: 'team', id: 'team-dev', name: 'Development' },
            figures: figuresOf({ spentUsd: 80 }),
          },
        ],
      }),
    );
    openAt(`${OUTCOMES_PATH}?scope=organization&from=2026-11-18&to=2026-11-19&bucket=day`);

    const teams = await screen.findByRole('table');
    await screen.findByRole('heading', { name: 'Teams' });
    expect(within(teams).getByRole('link', { name: 'Development' }).getAttribute('href')).toBe(
      pageInTenant(
        `${OUTCOMES_PATH}?scope=team&from=2026-11-18&to=2026-11-19&bucket=day&metric=spent&view=chart&id=team-dev`,
      ),
    );
    expect(
      (
        screen.getByRole('combobox', { name: 'Whose figures' }) as HTMLSelectElement
      ).selectedOptions.item(0)?.textContent,
    ).toBe('Acme');
  });

  test('Given a period where nothing happened, when it shows, then it says so and offers a longer one, read by week', async () => {
    const asked = answering(outcomesView({ current: figuresOf({}) }));
    openAt();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    expect(await screen.findByText('Nothing in this period')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Last 90 days' }));

    await vi.waitFor(() => expect(asked.at(-1)?.get('bucket')).toBe('week'));
    expect(asked.at(-1)?.get('from')).toBe('2026-08-22');
  });

  test('Given a member who asks for a team they do not administer, when the API refuses, then the page says why', async () => {
    server.use(
      get('/me', meView({ role: 'member', teams: [] })),
      get('/teams', [developmentTeam]),
      http.get(apiUrl('/outcomes'), () =>
        refusal(403, {
          code: 'OUTCOMES_NOT_ALLOWED',
          message: 'You may read only your own outcomes, or those of a team you administer.',
        }),
      ),
    );
    openAt(`${OUTCOMES_PATH}?scope=team&id=team-dev`);

    expect(
      await screen.findByText(
        'You may read only your own outcomes, or those of a team you administer.',
      ),
    ).toBeTruthy();
  });

  test('Given a year of days by day in the URL, when it shows, then it is read by month and Day is disabled, with why beside it', async () => {
    const asked = answering(outcomesView());
    openAt(`${OUTCOMES_PATH}?from=2025-01-01&to=2026-11-19&bucket=day`);

    await screen.findByRole('group', { name: 'Figures over the period' });
    expect(screen.getByRole('radio', { name: 'Day' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('By day up to 366 days')).toBeTruthy();
    expect(asked[0]?.get('bucket')).toBe('month');
  });
});
