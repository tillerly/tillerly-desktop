import type { OutcomeFiguresView } from '@tillerly/contracts/outcomes/outcomes.types';
import { count, dollar, duration } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';

// The figures of Outcomes, each a tile and a chart: what it reads of the API's figures, how it is
// written, and which way is better.

export type OutcomeMetric =
  | 'spent'
  | 'merged'
  | 'pullRequests'
  | 'costPerTicket'
  | 'timeToMerge'
  | 'followUps'
  | 'humanActions'
  | 'interrupted'
  | 'runnerWait'
  | 'sessions';

// In the order the tiles show them (the brief).
export const OUTCOME_METRICS: readonly OutcomeMetric[] = [
  'spent',
  'merged',
  'pullRequests',
  'costPerTicket',
  'timeToMerge',
  'followUps',
  'humanActions',
  'interrupted',
  'runnerWait',
  'sessions',
];

// What the page opens on when the URL names no figure.
export const DEFAULT_METRIC: OutcomeMetric = 'spent';

type FigureKind = 'usd' | 'count' | 'duration' | 'ratio';

// Which way a figure gets better: more delivered is better, more waste is worse; more spent or more
// sessions is neither, when more is merged.
export type Better = 'up' | 'down' | 'neither';

interface MetricSpec {
  figure: (figures: OutcomeFiguresView) => number | null;
  kind: FigureKind;
  better: Better;
}

const METRICS: Record<OutcomeMetric, MetricSpec> = {
  spent: { figure: (f) => f.spentUsd, kind: 'usd', better: 'neither' },
  merged: { figure: (f) => f.merged, kind: 'count', better: 'up' },
  pullRequests: { figure: (f) => f.pullRequestsMerged, kind: 'count', better: 'up' },
  costPerTicket: { figure: (f) => f.costPerMergedTicketUsd, kind: 'usd', better: 'down' },
  timeToMerge: { figure: (f) => f.timeToMergeMedianMs, kind: 'duration', better: 'down' },
  followUps: { figure: (f) => f.followUpsPerTicket, kind: 'ratio', better: 'down' },
  humanActions: { figure: (f) => f.humanActionsPerTicket, kind: 'ratio', better: 'down' },
  interrupted: { figure: (f) => f.interruptedSessions, kind: 'count', better: 'down' },
  runnerWait: { figure: (f) => f.runnerWaitMedianMs, kind: 'duration', better: 'down' },
  sessions: { figure: (f) => f.sessions, kind: 'count', better: 'neither' },
};

// A figure per ticket, to one decimal.
const RATIO_STEP = 10;

const FORMAT: Record<FigureKind, (value: number) => string> = {
  usd: (value) => dollar(value),
  count: (value) => count(value),
  duration: (value) => duration(value),
  ratio: (value) => count(Math.round(value * RATIO_STEP) / RATIO_STEP),
};

// A metric's figure, null when there is nothing to divide or to rank (the page writes "—", never 0).
export const figureOf = (metric: OutcomeMetric, figures: OutcomeFiguresView): number | null =>
  METRICS[metric].figure(figures);

export const formatFigure = (metric: OutcomeMetric, value: number | null): string =>
  value === null ? i18n.t('ui:none') : FORMAT[METRICS[metric].kind](value);

export const betterOf = (metric: OutcomeMetric): Better => METRICS[metric].better;

export const isOutcomeMetric = (value: string | null): value is OutcomeMetric =>
  OUTCOME_METRICS.some((metric) => metric === value);
