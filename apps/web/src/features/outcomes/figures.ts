import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';
import { calendarDay } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { OutcomeMetric } from './metrics';
import { dayIn } from './periods';

// What a tile says under its figure, beyond its change: the wait for an offline machine is measured
// since RunBlocked was first written (D150), and is not measured at all before.
const HINT: Record<OutcomeMetric, (view: OutcomesView) => string | null> = {
  spent: () => null,
  merged: () => null,
  pullRequests: () => null,
  costPerTicket: () => null,
  timeToMerge: () => null,
  followUps: () => null,
  humanActions: () => null,
  interrupted: () => null,
  runnerWait: (view) => {
    if (view.runnerWaitSince === null) {
      return i18n.t('outcomes:tiles.notMeasured');
    }
    const since = dayIn(new Date(view.runnerWaitSince), view.tz);
    return since > view.current.from
      ? i18n.t('outcomes:tiles.measuredSince', { day: calendarDay(since, 'full') })
      : null;
  },
  sessions: () => null,
};

// What a tile of Outcomes says beyond its figure (its HINT, above), and whether the period shown
// is a quiet one, where nothing happened.
export const tileHintOf = (metric: OutcomeMetric, view: OutcomesView): string | null =>
  HINT[metric](view);

// A period where nothing happened: no session, nothing merged.
export const isQuietPeriod = (view: OutcomesView): boolean =>
  view.current.totals.sessions === 0 &&
  view.current.totals.spentUsd === 0 &&
  view.current.totals.merged === 0 &&
  view.current.totals.pullRequestsMerged === 0;
