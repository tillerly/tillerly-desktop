import { expect, test } from './support/answers';
import { filmedContext } from './support/contexts';
import { DEVELOPER } from '../stack/stack.constants';
import { markMergedNow, removeBuilderTicket, seedBuilderTicket } from './support/builder';
import { seedFinishedSessions } from './support/runs';
import { dashboardPathOf, signIn, StackApi } from './support/stack-api';
import type { OutcomesRow, SeededStep, TeamRow } from './support/support.interface';

// Outcomes (D149, D152): over the API, a merged ticket counted in the member's, their team's and
// the organization's last 7 days, a team of nobody's not found and a range refused; on the page,
// the figures over the days chosen, a tile's chart, the breakdown and the previous period, a
// member who is no admin offered only themselves — no choice to make —, and a person's own tenant,
// whose teams are never asked for.

// A repository no other spec imports, and a key no other spec seeds.
const REPOSITORY = 'acme/service-58';
const KEY = 'ACME-701';
const TZ = 'Europe/Rome';

const DONE: SeededStep = { state: 'done', detail: {} };

// A calendar day in Rome, some days before today.
const dayInRome = (daysBefore: number): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(
    new Date(Date.now() - daysBefore * 24 * 60 * 60 * 1000),
  );

// The last 7 days by day in Rome, of a scope.
const lastWeekOf = (scope: string): string =>
  `/outcomes?${scope}&from=${dayInRome(6)}&to=${dayInRome(0)}&bucket=day&tz=${encodeURIComponent(TZ)}`;

// Outcomes (D149) over the API, as the page reads it: the member's own last 7 days, their team's
// and the organization's; a team of nobody's not found, a range the query refuses.
test.describe('Outcomes over a range of days: the member, their team, the organization (D149)', () => {
  test('Given a Builder ticket merged now, when the member reads their own last 7 days by day, their team’s and the organization’s, then today counts it in each, the team’s row of theirs too; a team of nobody’s is not found, and a year and more by day, or a time zone of nowhere, is refused', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    await removeBuilderTicket(KEY);
    const before = await api.get<OutcomesRow>(lastWeekOf('scope=member'));

    const id = await seedBuilderTicket({
      key: KEY,
      summary: 'Count the merged tickets',
      projectId: project.id,
      status: 'done',
      planId: null,
      steps: { plan: DONE, publish: DONE, resolve: DONE, pull_request: DONE, ci: DONE, qa: DONE },
    });
    await markMergedNow(id);
    const own = await api.get<OutcomesRow>(lastWeekOf('scope=member'));

    expect(own.subject.kind).toBe('member');
    expect(own.breakdown).toEqual([]);
    expect(own.current).toMatchObject({ from: dayInRome(6), to: dayInRome(0) });
    expect(own.current.series.map((point) => point.start)).toHaveLength(7);
    expect(own.current.totals.merged).toBe(before.current.totals.merged + 1);
    expect(own.current.series.at(-1)?.figures.merged).toBe(
      (before.current.series.at(-1)?.figures.merged ?? 0) + 1,
    );
    expect(own.previous).toMatchObject({ from: dayInRome(13), to: dayInRome(7) });

    // The member's team, read by its admin: a row per member who was in it, theirs counting it.
    const team = (await api.get<TeamRow[]>('/teams')).find((each) =>
      each.members.some((member) => member.email === DEVELOPER.email),
    );
    expect(team, 'the member’s team').toBeDefined();
    const developerId = team?.members.find((member) => member.email === DEVELOPER.email)?.memberId;
    const ofTeam = await api.get<OutcomesRow>(lastWeekOf(`scope=team&id=${team?.id ?? ''}`));
    expect(ofTeam.subject).toMatchObject({ kind: 'team', id: team?.id });
    expect(
      ofTeam.breakdown.find((row) => row.subject.id === developerId)?.figures.merged,
    ).toBeGreaterThanOrEqual(1);

    // The organization, read by its admin: every member, a row per team.
    const ofOrganization = await api.get<OutcomesRow>(lastWeekOf('scope=organization'));
    expect(ofOrganization.current.totals.merged).toBeGreaterThanOrEqual(own.current.totals.merged);
    expect(ofOrganization.breakdown.map((row) => row.subject.id)).toContain(team?.id);

    // A team of nobody's in the organization is not found; what the query refuses, refused.
    expect(await api.refusal(lastWeekOf('scope=team&id=no-such-team'))).toEqual({
      status: 404,
      code: 'TEAM_NOT_FOUND',
    });
    const yearByDay = await api.refusal(
      `/outcomes?scope=member&from=${dayInRome(400)}&to=${dayInRome(0)}&bucket=day&tz=UTC`,
    );
    expect(yearByDay.status).toBe(400);
    const nowhere = await api.refusal(
      `/outcomes?scope=member&from=${dayInRome(6)}&to=${dayInRome(0)}&bucket=day&tz=Mars%2FOlympus`,
    );
    expect(nowhere.status).toBe(400);
  });
});

// The page of a member who joined (they read only themselves), and the ticket the member merges
// through the Builder on it.
const PAGE_REPOSITORY = 'acme/service-59';
const PAGE_KEY = 'ACME-702';
const JOINED_PASSWORD = 'the password of the e2e outcomes';

// Outcomes, the page (D149, D152): what the member reads and changes on it, and what a member
// who is no admin is refused.
test.describe('/outcomes: the figures over any days, a tile’s chart, the breakdown (D149)', () => {
  test('Given a Builder ticket merged now, when the member opens Outcomes from the sidebar, picks today on the calendar, the merged tile, the table and the previous period, then opens their team and themselves from its rows, then each shows what it must, in the URL', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([PAGE_REPOSITORY]);
    await removeBuilderTicket(PAGE_KEY);
    const id = await seedBuilderTicket({
      key: PAGE_KEY,
      summary: 'Chart the merged tickets',
      projectId: project.id,
      status: 'done',
      planId: null,
      steps: { plan: DONE, publish: DONE, resolve: DONE, pull_request: DONE, ci: DONE, qa: DONE },
    });
    await markMergedNow(id);
    // What the member's sessions cost today and yesterday: Spent, by agent.
    await seedFinishedSessions([
      { id: 'e2e-outcomes-resolver', daysAgo: 0, actorType: 'resolver', costUsd: 1.2 },
      { id: 'e2e-outcomes-planner', daysAgo: 1, actorType: 'planner', costUsd: 0.8 },
    ]);

    // Opened from the sidebar on its defaults: the last 30 days by day, Spent on the chart,
    // stacked by agent.
    await page.getByRole('link', { name: 'Outcomes' }).click();
    await expect(page).toHaveURL(/\/outcomes$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Outcomes' })).toBeVisible();
    const period = page.getByRole('button', { name: 'Period' });
    await expect(period).toHaveText('Last 30 days');
    const tiles = page.getByRole('group', { name: 'Figures over the period' });
    await expect(tiles.getByRole('button', { name: /^Spent/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(tiles.getByRole('button', { name: /^Spent/ })).not.toContainText('$0.00');
    const chart = page.getByRole('region', { name: 'Spent, by day' });
    await expect(chart.getByText('Resolver')).toBeVisible();
    await expect(chart.getByText('Planner')).toBeVisible();

    // Today alone, from the calendar: one day is a period, its merged ticket counted.
    await period.click();
    await page
      .getByRole('button', { name: /^Today, / })
      .first()
      .click();
    await page.getByRole('button', { name: 'Show these days' }).click();
    const today = dayInRome(0);
    await expect(page).toHaveURL(new RegExp(`from=${today}&to=${today}&bucket=day`));
    await expect(period).not.toHaveText('All time');
    const merged = tiles.getByRole('button', { name: /^Merged through the Builder/ });
    await expect(merged).not.toContainText(/^Merged through the Builder0/);

    // Its tile, as a table, beside the day before.
    await merged.click();
    await expect(
      page.getByRole('heading', { name: 'Merged through the Builder, by day' }),
    ).toBeVisible();
    await page.getByRole('radio', { name: 'Table' }).click();
    await page.getByRole('switch', { name: 'Previous period' }).click();
    await expect(page).toHaveURL(/metric=merged&view=table&previous=1/);
    const points = page.getByRole('table');
    await expect(points.getByRole('columnheader', { name: 'Previous period' })).toBeVisible();
    await expect(points.getByRole('row')).toHaveCount(2);

    // The organization, then the member's team from its row, then the member from the team's:
    // each over the same day.
    const scope = page.getByRole('combobox', { name: 'Whose figures' });
    await scope.selectOption({ index: 1 });
    await expect(page).toHaveURL(/scope=organization/);
    await expect(page.getByRole('heading', { name: 'Teams' })).toBeVisible();
    await page.getByRole('link', { name: 'Development' }).click();
    await expect(page).toHaveURL(new RegExp(`scope=team&from=${today}&to=${today}.*&id=`));
    await expect(page.getByRole('heading', { name: 'Members' })).toBeVisible();
    await expect(scope).toHaveValue(/^team:/);
    await page.getByRole('row').filter({ hasText: DEVELOPER.email }).getByRole('link').click();
    await expect(page).toHaveURL(/scope=member&.*id=/);
    await expect(page.getByRole('heading', { name: 'Members' })).toHaveCount(0);
    await expect(
      tiles.getByRole('button', { name: /^Merged through the Builder/ }),
    ).not.toContainText(/^Merged through the Builder0/);
  });

  test('Given the person in their own tenant, when they open Outcomes, then their own figures show, the teams are never asked for, and there is no Whose figures to choose (D174)', async ({
    page,
  }) => {
    await signIn(page);
    const own = await new StackApi(page, 'personal').workTenantId();
    const teamsAsked: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('/teams')) teamsAsked.push(request.url());
    });

    await page.goto(`/t/${own}/outcomes`);

    await expect(page.getByRole('heading', { name: 'Outcomes', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Period' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Whose figures' })).toHaveCount(0);
    expect(teamsAsked).toEqual([]);
  });

  test.describe('a member who joined', () => {
    test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

    test('Given a member who joined Development and is no admin, when they open Outcomes, then they are offered only themselves — no Whose figures to choose —, a period with nothing says so, and All time offers no longer one; asking for the team, they are refused', async ({
      page,
      browser,
    }) => {
      await signIn(page);
      await page.goto('/settings/teams');
      const stamp = Date.now();
      const form = page.getByRole('form', { name: 'Invite a person' });
      await form.getByLabel('Email').fill(`e2e-outcomes-${stamp}@acme.example`);
      await form.getByRole('button', { name: 'Create invitation' }).click();
      await expect(form.getByLabel('Email')).toHaveValue('');
      const invitation = await page.evaluate(() => navigator.clipboard.readText());
      const team = (await new StackApi(page).get<TeamRow[]>('/teams')).find(
        (each) => each.name === 'Development',
      );

      const context = await filmedContext(browser);
      const joined = await context.newPage();
      await joined.goto(new URL(dashboardPathOf(invitation), page.url()).toString());
      await joined.getByRole('textbox', { name: 'Your name' }).fill(`Hedy ${stamp}`);
      await joined.getByLabel('Choose a password').fill(JOINED_PASSWORD);
      await joined.getByRole('button', { name: 'Join' }).click();
      await joined.getByRole('link', { name: 'Open the dashboard' }).click();

      await joined.getByRole('link', { name: 'Outcomes' }).click();
      await expect(joined.getByText('Nothing in this period')).toBeVisible();
      await expect(joined.getByRole('combobox', { name: 'Whose figures' })).toHaveCount(0);
      // From the period's menu: 90 days, read by week; then All time, which holds the whole history,
      // so the quiet page offers no longer period, nor asks for one — the stack's history may begin
      // today, which offers none at 30 days either.
      const period = joined.getByRole('button', { name: 'Period' });
      const presets = joined.getByRole('dialog');
      await period.click();
      await presets.getByRole('button', { name: 'Last 90 days' }).click();
      await expect(joined).toHaveURL(/bucket=week/);
      await period.click();
      await presets.getByRole('button', { name: 'All time' }).click();
      // The button then names the days it holds: on a history begun today, today's date.
      await expect(period).not.toHaveText('Last 90 days');
      const quiet = joined.getByRole('main');
      await expect(quiet.getByText('Nothing in this period')).toBeVisible();
      await expect(
        quiet.getByText('No session ran and nothing was merged on these days.', { exact: true }),
      ).toBeVisible();
      await expect(quiet.getByText(/Try a longer period/)).toHaveCount(0);
      for (const preset of ['Last 90 days', 'Last 12 months']) {
        await expect(quiet.getByRole('button', { name: preset })).toHaveCount(0);
      }

      await joined.goto(
        new URL(`/outcomes?scope=team&id=${team?.id ?? ''}`, page.url()).toString(),
      );
      await expect(
        joined.getByText(/A member reads their own outcomes; a team's admin the team's/),
      ).toBeVisible();
      await context.close();
    });
  });
});
