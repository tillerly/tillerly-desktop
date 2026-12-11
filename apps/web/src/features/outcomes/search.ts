import type { PeriodBucket } from '@tillerly/contracts/common/common.types';
import {
  calendarDaySchema,
  periodBucketSchema,
} from '@tillerly/contracts/common/common.validators';
import type { OutcomeScopeKind, OutcomesQuery } from '@tillerly/contracts/outcomes/outcomes.types';
import { outcomeScopeKindSchema } from '@tillerly/contracts/outcomes/outcomes.validators';
import { DEFAULT_METRIC, isOutcomeMetric, type OutcomeMetric } from './metrics';
import { bucketFor, dayBucketAllowed, DEFAULT_PRESET, presetRange, type DayRange } from './periods';

// What Outcomes shows, as the URL holds it (the brief):
// /outcomes?scope=&id=&from=&to=&bucket=&metric=&view=&previous=. What the URL does not name, or names
// wrongly, is the default: the viewer, the last 30 days by day, Spent on a chart.

export type OutcomeChartView = 'chart' | 'table';

export const OUTCOME_CHART_VIEWS: readonly OutcomeChartView[] = ['chart', 'table'];

export interface OutcomesSearch {
  scope: OutcomeScopeKind;
  // A team's or a member's id; none for the viewer and the organization.
  id: string | null;
  from: string;
  to: string;
  bucket: PeriodBucket;
  metric: OutcomeMetric;
  view: OutcomeChartView;
  previous: boolean;
}

// Day, Week, Month, in the order the granularity offers them.
export const OUTCOME_BUCKETS: readonly PeriodBucket[] = periodBucketSchema.options;

export const OUTCOME_PARAMS = {
  scope: 'scope',
  id: 'id',
  from: 'from',
  to: 'to',
  bucket: 'bucket',
  metric: 'metric',
  view: 'view',
  previous: 'previous',
} as const;

const PREVIOUS_ON = '1';

// The period of the URL when both its days are days, in order, and none after today.
const rangeOf = (params: URLSearchParams, today: string): DayRange => {
  const from = calendarDaySchema.safeParse(params.get(OUTCOME_PARAMS.from));
  const to = calendarDaySchema.safeParse(params.get(OUTCOME_PARAMS.to));
  if (!from.success || !to.success || from.data > to.data || to.data > today) {
    return presetRange(DEFAULT_PRESET, today, today);
  }
  return { from: from.data, to: to.data };
};

// The granularity of the URL, unless it is Day over a year of days: then the period's own.
const bucketOf = (params: URLSearchParams, range: DayRange): PeriodBucket => {
  const bucket = periodBucketSchema.safeParse(params.get(OUTCOME_PARAMS.bucket));
  if (!bucket.success || (bucket.data === 'day' && !dayBucketAllowed(range))) {
    return bucketFor(range);
  }
  return bucket.data;
};

const scopeOf = (params: URLSearchParams): OutcomeScopeKind => {
  const scope = outcomeScopeKindSchema.safeParse(params.get(OUTCOME_PARAMS.scope));
  return scope.success ? scope.data : 'member';
};

// A team is named by its id; a member by theirs, or none for the viewer; the organization by none.
const idOf = (params: URLSearchParams, scope: OutcomeScopeKind): string | null =>
  scope === 'organization' ? null : params.get(OUTCOME_PARAMS.id);

export const searchOf = (params: URLSearchParams, today: string): OutcomesSearch => {
  const range = rangeOf(params, today);
  const scope = scopeOf(params);
  const metric = params.get(OUTCOME_PARAMS.metric);
  return {
    scope: idOf(params, scope) === null && scope === 'team' ? 'member' : scope,
    id: idOf(params, scope),
    from: range.from,
    to: range.to,
    bucket: bucketOf(params, range),
    metric: isOutcomeMetric(metric) ? metric : DEFAULT_METRIC,
    view: params.get(OUTCOME_PARAMS.view) === 'table' ? 'table' : 'chart',
    previous: params.get(OUTCOME_PARAMS.previous) === PREVIOUS_ON,
  };
};

// The URL of a search: every field written, so that a link opens what was shown.
export const paramsOf = (search: OutcomesSearch): URLSearchParams => {
  const params = new URLSearchParams([
    [OUTCOME_PARAMS.scope, search.scope],
    [OUTCOME_PARAMS.from, search.from],
    [OUTCOME_PARAMS.to, search.to],
    [OUTCOME_PARAMS.bucket, search.bucket],
    [OUTCOME_PARAMS.metric, search.metric],
    [OUTCOME_PARAMS.view, search.view],
  ]);
  if (search.id !== null) {
    params.set(OUTCOME_PARAMS.id, search.id);
  }
  if (search.previous) {
    params.set(OUTCOME_PARAMS.previous, PREVIOUS_ON);
  }
  return params;
};

// One field changed: the others as they were.
export const paramsWith = (
  search: OutcomesSearch,
  param: 'bucket' | 'metric' | 'view',
  value: string,
): URLSearchParams => {
  const params = paramsOf(search);
  params.set(OUTCOME_PARAMS[param], value);
  return params;
};

export const paramsWithPrevious = (search: OutcomesSearch, previous: boolean): URLSearchParams => {
  const params = paramsOf(search);
  params.delete(OUTCOME_PARAMS.previous);
  if (previous) {
    params.set(OUTCOME_PARAMS.previous, PREVIOUS_ON);
  }
  return params;
};

// Another period, read by its own granularity.
export const paramsWithPeriod = (search: OutcomesSearch, range: DayRange): URLSearchParams => {
  const params = paramsOf(search);
  params.set(OUTCOME_PARAMS.from, range.from);
  params.set(OUTCOME_PARAMS.to, range.to);
  params.set(OUTCOME_PARAMS.bucket, bucketFor(range));
  return params;
};

// Another scope over the same period: a team or a member of a breakdown, or the scope menu's.
export const paramsWithScope = (
  search: OutcomesSearch,
  scope: OutcomeScopeKind,
  id: string | null,
): URLSearchParams => {
  const params = paramsOf(search);
  params.set(OUTCOME_PARAMS.scope, scope);
  params.delete(OUTCOME_PARAMS.id);
  if (id !== null) {
    params.set(OUTCOME_PARAMS.id, id);
  }
  return params;
};

// What GET /api/outcomes is asked.
export const queryOf = (search: OutcomesSearch, tz: string): OutcomesQuery => ({
  scope: search.scope,
  id: search.id ?? undefined,
  from: search.from,
  to: search.to,
  bucket: search.bucket,
  tz,
});
