import type { OutcomeRowView, OutcomeScopeKind } from '@tillerly/contracts/outcomes/outcomes.types';
import type { Column } from '@tillerly/ui/organisms/columns';
import { figureOf, type OutcomeMetric } from './metrics';

// The breakdown under the chart: the organization's by team, a team's by member, a row each
// over the period, sorted by a figure — Spent first, as the API answers — and opening its own scope.

export type BreakdownColumn = 'name' | OutcomeMetric;

export type BreakdownMetric =
  'spent' | 'merged' | 'pullRequests' | 'costPerTicket' | 'timeToMerge' | 'followUps';

export const BREAKDOWN_METRICS: readonly BreakdownMetric[] = [
  'spent',
  'merged',
  'pullRequests',
  'costPerTicket',
  'timeToMerge',
  'followUps',
];

// The columns of figures hidden on a narrow screen: the name, Spent and Merged stay.
const NARROW_HIDDEN: ReadonlySet<OutcomeMetric> = new Set([
  'pullRequests',
  'costPerTicket',
  'timeToMerge',
  'followUps',
]);

export const breakdownColumnOf = (metric: OutcomeMetric): Column<OutcomeMetric> => ({
  label: metric,
  numeric: true,
  className: NARROW_HIDDEN.has(metric) ? 'hidden md:table-cell' : undefined,
});

export interface BreakdownSort {
  metric: OutcomeMetric;
  descending: boolean;
}

export const DEFAULT_SORT: BreakdownSort = { metric: 'spent', descending: true };

// The same figure pressed again turns the order; another one sorts by it, most first.
export const sortAfter = (sort: BreakdownSort, metric: OutcomeMetric): BreakdownSort => ({
  metric,
  descending: sort.metric === metric ? !sort.descending : true,
});

// A missing figure ("—") last, whichever the order.
const compare = (a: number | null, b: number | null, descending: boolean): number => {
  if (a === null || b === null) {
    return (a === null ? 1 : 0) - (b === null ? 1 : 0);
  }
  return descending ? b - a : a - b;
};

// What a screen reader hears of a column's order.
export const ariaSortOf = (
  sort: BreakdownSort,
  metric: OutcomeMetric,
): 'ascending' | 'descending' | 'none' => {
  if (sort.metric !== metric) {
    return 'none';
  }
  return sort.descending ? 'descending' : 'ascending';
};

export const sortedRows = (
  rows: readonly OutcomeRowView[],
  sort: BreakdownSort,
): OutcomeRowView[] =>
  rows
    .slice()
    .sort((a, b) =>
      compare(figureOf(sort.metric, a.figures), figureOf(sort.metric, b.figures), sort.descending),
    );

// What a breakdown's rows are, by whose figures they break down: none for a member.
export type BreakdownKind = 'teams' | 'members';

const BREAKDOWN_KIND: Record<OutcomeScopeKind, BreakdownKind | null> = {
  organization: 'teams',
  team: 'members',
  member: null,
};

export const breakdownKindOf = (scope: OutcomeScopeKind): BreakdownKind | null =>
  BREAKDOWN_KIND[scope];
