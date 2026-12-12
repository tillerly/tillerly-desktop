import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { PeriodBucket } from '@tillerly/contracts/common/common.types';
import { OUTCOME_AGENTS } from '@tillerly/contracts/outcomes/outcomes.constants';
import type { TooltipValueType } from 'recharts';
import { calendarDay, type CalendarDayStyle } from '@tillerly/ui/lib/format/format';
import { figureOf, formatFigure, type OutcomeMetric } from './metrics';
import type { OutcomeFiguresView, OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

// The chart of the tile chosen: a bar per bucket of the period, Spent stacked by the agents of its
// sessions, and the previous period's figure of the same bucket, by its place, drawn dashed when
// asked.
//
// A bucket as the chart reads it: its first day, the figure, the previous period's, and what each
// agent's sessions spent in it. The keys are the chart's series, named as its config names them.
export type ChartPoint = Record<ActorType, number> & {
  start: string;
  value: number | null;
  previous: number | null;
};

// The series the chart draws as bars: Spent's agents stacked, else the figure alone.
export type ChartSeries = ActorType | 'value';

export const PREVIOUS_SERIES = 'previous';

// The theme's chart colours (D152), the agents in their order; the previous period grey.
const AGENT_COLOUR: Record<ActorType, string> = {
  triage: 'var(--chart-1)',
  resolver: 'var(--chart-2)',
  planner: 'var(--chart-3)',
  publisher: 'var(--chart-4)',
};

export const VALUE_COLOUR = 'var(--chart-1)';

export const PREVIOUS_COLOUR = 'var(--chart-5)';

export const colourOf = (series: ChartSeries): string =>
  series === 'value' ? VALUE_COLOUR : AGENT_COLOUR[series];

const spentBy = (figures: OutcomeFiguresView, agent: ActorType): number =>
  figures.spentByAgent.find((spend) => spend.agent === agent)?.spentUsd ?? 0;

// The previous period's buckets are matched by their place: its first with the period's first.
export const pointsOf = (view: OutcomesView, metric: OutcomeMetric): ChartPoint[] =>
  view.current.series.map((point, index) => {
    const before = view.previous.series[index];
    return {
      start: point.start,
      value: figureOf(metric, point.figures),
      previous: before === undefined ? null : figureOf(metric, before.figures),
      triage: spentBy(point.figures, 'triage'),
      resolver: spentBy(point.figures, 'resolver'),
      planner: spentBy(point.figures, 'planner'),
      publisher: spentBy(point.figures, 'publisher'),
    };
  });

const BARS: Record<OutcomeMetric, readonly ChartSeries[]> = {
  spent: OUTCOME_AGENTS,
  merged: ['value'],
  pullRequests: ['value'],
  costPerTicket: ['value'],
  timeToMerge: ['value'],
  followUps: ['value'],
  humanActions: ['value'],
  interrupted: ['value'],
  runnerWait: ['value'],
  sessions: ['value'],
};

export const barsOf = (metric: OutcomeMetric): readonly ChartSeries[] => BARS[metric];

// The order the legend and the tooltip name the series in: the agents in their fixed order, then the
// figure, then the previous period — never alphabetical, so that a colour keeps its place.
const SERIES_ORDER: readonly string[] = OUTCOME_AGENTS.map((agent): string => agent).concat(
  'value',
  PREVIOUS_SERIES,
);

export const seriesRankOf = (series: string): number => SERIES_ORDER.indexOf(series);

// The previous period's line, when asked.
export const previousSeriesOf = (previous: boolean): readonly string[] =>
  previous ? [PREVIOUS_SERIES] : [];

// A legend when there is more than one series to tell apart; a single one is named by the title.
export const legendShown = (metric: OutcomeMetric, previous: boolean): boolean =>
  barsOf(metric).length > 1 || previous;

const ROUNDED_TOP: [number, number, number, number] = [4, 4, 0, 0];

// The top of a stack rounded, the bars under it square.
export const radiusOf = (index: number, count: number): [number, number, number, number] =>
  index === count - 1 ? ROUNDED_TOP : [0, 0, 0, 0];

// A value the tooltip shows, written as its figure is; one that is not a number is "—".
export const tooltipValueOf = (
  metric: OutcomeMetric,
  value: TooltipValueType | undefined,
): string => formatFigure(metric, typeof value === 'number' ? value : null);

// A bucket named on the axis: its day, a week by its Monday, a month by its name.
const BUCKET_STYLE: Record<PeriodBucket, CalendarDayStyle> = {
  day: 'dayMonth',
  week: 'dayMonth',
  month: 'monthYear',
};

export const bucketLabel = (start: string, bucket: PeriodBucket): string =>
  calendarDay(start, BUCKET_STYLE[bucket]);
