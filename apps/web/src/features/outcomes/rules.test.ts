import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { figuresOf, outcomesView } from '@/mocks/fixtures/outcomes';
import { developmentTeam, lendingTeam } from '@/mocks/fixtures/teams';
import { sortAfter, sortedRows, DEFAULT_SORT } from './breakdown';
import { changeOf } from './change';
import { pointsOf } from './chart-data';
import { tileHintOf } from './figures';
import { changeLabelOf, periodLabelOf, scopeLabelOf } from './labels';
import { betterOf, formatFigure } from './metrics';
import {
  bucketFor,
  presetOf,
  presetRange,
  quietDescriptionOf,
  quietPresetsOf,
  rangeOfPicked,
} from './periods';
import { offersScopeChoice, scopeOptionsOf } from './scopes';
import type { MeView } from '@tillerly/contracts/members/members.types';
import { paramsWithPeriod, searchOf, type OutcomesSearch } from './search';

// The rules of the page Outcomes: the presets and the granularity of a period, its name, one day
// picked; the URL's defaults and its wrong values, another period's granularity; Spent's and the
// cost per ticket's change, none from nothing; the chart's points and the breakdown's sort; the
// wait's hint; the scope menu of a member, a team's admin, an organization admin, and a member
// opened from a row.

const TODAY = '2026-11-19';

const searchAt = (query: string): OutcomesSearch => searchOf(new URLSearchParams(query), TODAY);

describe('The periods of Outcomes', () => {
  test('Given today, when each preset is read, then it ends today; All time begins on the organization’s first day', () => {
    expect(presetRange('last7', TODAY, '2026-01-05')).toEqual({ from: '2026-11-13', to: TODAY });
    expect(presetRange('last30', TODAY, '2026-01-05').from).toBe('2026-10-21');
    expect(presetRange('thisYear', TODAY, '2026-01-05').from).toBe('2026-01-01');
    expect(presetRange('last12Months', TODAY, '2026-01-05').from).toBe('2025-11-20');
    expect(presetRange('allTime', TODAY, '2026-01-05').from).toBe('2026-01-05');
  });

  test('Given periods of every length, when their granularity is chosen, then by day up to a month, by week up to six months, then by month', () => {
    expect(bucketFor({ from: '2026-11-19', to: TODAY })).toBe('day');
    expect(bucketFor(presetRange('last30', TODAY, TODAY))).toBe('day');
    expect(bucketFor(presetRange('last90', TODAY, TODAY))).toBe('week');
    expect(bucketFor(presetRange('last12Months', TODAY, TODAY))).toBe('month');
  });

  test('Given a period, when the menu names it, then one day by its date, a preset by its name, else its days; All time only once its first day is known', () => {
    expect(periodLabelOf(presetRange('last90', TODAY, TODAY), TODAY, null)).toBe('Last 90 days');
    expect(periodLabelOf({ from: '2026-03-03', to: '2026-03-19' }, TODAY, null)).toBe(
      '3 Mar 2026 – 19 Mar 2026',
    );
    expect(periodLabelOf({ from: TODAY, to: TODAY }, TODAY, TODAY)).toBe('19 Nov 2026');
    expect(presetOf({ from: '2026-01-05', to: TODAY }, TODAY, null)).toBeNull();
    expect(presetOf({ from: '2026-01-05', to: TODAY }, TODAY, '2026-01-05')).toBe('allTime');
  });

  test('Given a quiet period, when the longer ones are offered, then those that reach further back, All time once its first day is known; none once it begins on or before the history’s first day, which asks for none', () => {
    const last30 = presetRange('last30', TODAY, TODAY);
    expect(quietPresetsOf(last30, TODAY, '2025-01-05')).toEqual([
      'last90',
      'last12Months',
      'allTime',
    ]);
    expect(quietPresetsOf(last30, TODAY, null)).toEqual(['last90', 'last12Months']);
    expect(quietPresetsOf(presetRange('last90', TODAY, TODAY), TODAY, '2026-01-05')).toEqual([
      'last12Months',
      'allTime',
    ]);
    // A history begun within the period, or All time itself: nothing longer holds more.
    expect(quietPresetsOf(last30, TODAY, '2026-11-01')).toEqual([]);
    const allTime = presetRange('allTime', TODAY, '2026-01-05');
    expect(quietPresetsOf(allTime, TODAY, '2026-01-05')).toEqual([]);
    expect(quietDescriptionOf(quietPresetsOf(allTime, TODAY, '2026-01-05'))).toBe('quiet.longest');
    expect(quietDescriptionOf(['last90'])).toBe('quiet.description');
  });

  test('Given a day picked on the calendar and no second one, when it is shown, then it is one day', () => {
    expect(rangeOfPicked({ from: new Date(2026, 2, 12) })).toEqual({
      from: '2026-03-12',
      to: '2026-03-12',
    });
    expect(rangeOfPicked(undefined)).toBeNull();
  });
});

describe('What the URL holds (the brief)', () => {
  test('Given a URL that names nothing, when it is read, then the viewer’s last 30 days by day, Spent on a chart, no previous period', () => {
    expect(searchAt('')).toEqual({
      scope: 'member',
      id: null,
      from: '2026-10-21',
      to: TODAY,
      bucket: 'day',
      metric: 'spent',
      view: 'chart',
      previous: false,
    });
  });

  test('Given a URL with wrong values, when it is read, then each falls back on its default: a period after today, Day over a year, a team with no id, an unknown figure', () => {
    expect(searchAt('from=2026-11-01&to=2026-12-01')).toMatchObject({ from: '2026-10-21' });
    expect(searchAt('from=2024-01-01&to=2026-11-19&bucket=day').bucket).toBe('month');
    expect(searchAt('scope=team')).toMatchObject({ scope: 'member', id: null });
    expect(searchAt('metric=profit').metric).toBe('spent');
    expect(searchAt('scope=organization&id=x').id).toBeNull();
  });

  test('Given another period chosen, when the URL is written, then its granularity is the new period’s own and the rest is kept', () => {
    const params = paramsWithPeriod(searchAt('metric=merged&bucket=day'), {
      from: '2026-01-01',
      to: TODAY,
    });
    expect(params.get('bucket')).toBe('month');
    expect(params.get('metric')).toBe('merged');
  });
});

describe('A figure beside the previous period', () => {
  test('Given more spent and a cheaper ticket, when they are compared, then Spent is neither better nor worse and the cost per ticket is better', () => {
    const spent = changeOf(80, 50, betterOf('spent'));
    const cost = changeOf(20, 25, betterOf('costPerTicket'));
    expect(spent).toEqual({ direction: 'up', ratio: 0.6, tone: 'neutral' });
    expect(spent === null ? null : changeLabelOf(spent)).toBe('Up 60%');
    expect(cost === null ? null : changeLabelOf(cost)).toBe('Down 20% · better');
  });

  test('Given nothing before, or a figure with nothing to divide, when compared, then there is no change to show, and the figure is a dash', () => {
    expect(changeOf(3, 0, 'up')).toBeNull();
    expect(changeOf(null, 2, 'down')).toBeNull();
    expect(formatFigure('costPerTicket', null)).toBe('—');
    expect(formatFigure('followUps', 2.46)).toBe('2.5');
  });
});

describe('The chart and the breakdown', () => {
  test('Given a period, when its points are drawn, then each bucket holds its figure, the previous period’s by its place, and Spent by agent', () => {
    const [first] = pointsOf(outcomesView(), 'spent');
    expect(first).toMatchObject({ start: '2026-11-18', value: 80, previous: 50, resolver: 80 });
  });

  test('Given rows, when sorted by a figure, then most first, a missing one last; pressed again, the order turns', () => {
    const rows = [
      { subject: { kind: 'team' as const, id: 'a', name: 'A' }, figures: figuresOf({}) },
      {
        subject: { kind: 'team' as const, id: 'b', name: 'B' },
        figures: figuresOf({ costPerMergedTicketUsd: 30 }),
      },
      {
        subject: { kind: 'team' as const, id: 'c', name: 'C' },
        figures: figuresOf({ costPerMergedTicketUsd: 10 }),
      },
    ];
    const byCost = sortAfter(DEFAULT_SORT, 'costPerTicket');
    expect(sortedRows(rows, byCost).map((row) => row.subject.id)).toEqual(['b', 'c', 'a']);
    expect(
      sortedRows(rows, sortAfter(byCost, 'costPerTicket')).map((row) => row.subject.id),
    ).toEqual(['c', 'b', 'a']);
  });

  test('Given the wait for an offline machine, when it was never measured or measured after the period began, then its tile says so', () => {
    expect(tileHintOf('runnerWait', outcomesView())).toBe('Not measured yet');
    expect(
      tileHintOf('runnerWait', outcomesView({ runnerWaitSince: '2026-11-18T23:30:00Z' })),
    ).toBe('Measured since 19 Nov 2026');
    expect(
      tileHintOf('runnerWait', outcomesView({ runnerWaitSince: '2026-01-01T00:00:00Z' })),
    ).toBe(null);
  });
});

describe('Whose figures the menu offers', () => {
  const labelsOf = (me: MeView | undefined, query = '') =>
    scopeOptionsOf({
      me,
      kind: 'organization',
      teams: [developmentTeam, lendingTeam],
      search: searchAt(query),
      subject: null,
    }).map(scopeLabelOf);

  test('Given a member, a team’s admin and an organization admin, when the menu opens, then each is offered what they may read', () => {
    expect(labelsOf(meView({ role: 'member', teams: [] }))).toEqual(['Me']);
    expect(
      labelsOf(
        meView({ role: 'member', teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }] }),
      ),
    ).toEqual(['Me', 'Development']);
    expect(labelsOf(meView({ role: 'admin' }))).toEqual(['Me', 'Acme', 'Development', 'Lending']);
    expect(labelsOf(undefined)).toEqual(['Me']);
  });

  test('Given a member opened from a breakdown, when the menu is drawn, then it names them as the scope shown', () => {
    const options = scopeOptionsOf({
      me: meView({ role: 'admin' }),
      kind: 'organization',
      teams: [developmentTeam],
      search: searchAt('scope=member&id=member-bea'),
      subject: { kind: 'member', id: 'member-bea', name: 'Bea' },
    });
    expect(options.map(scopeLabelOf)).toEqual(['Me', 'Acme', 'Development', 'Bea']);
  });

  test("Given a person's own tenant, when the menu would open, then only their own figures are offered — whatever their organization's teams — and there is no choice to make (D174)", () => {
    const options = scopeOptionsOf({
      me: meView({ role: 'admin' }),
      kind: 'personal',
      teams: [developmentTeam],
      search: searchAt(''),
      subject: null,
    });

    expect(options.map(scopeLabelOf)).toEqual(['Me']);
    expect(offersScopeChoice(options)).toBe(false);
    expect(
      offersScopeChoice(
        scopeOptionsOf({
          me: meView({ role: 'admin' }),
          kind: 'organization',
          teams: [],
          search: searchAt(''),
          subject: null,
        }),
      ),
    ).toBe(true);
  });
});
