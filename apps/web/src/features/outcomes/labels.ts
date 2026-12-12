import type { PeriodBucket } from '@tillerly/contracts/common/common.types';
import { calendarDay, percent } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { ChartConfig } from '@tillerly/ui/atoms/chart';
import type { FigureChange } from './change';
import { barsOf, colourOf, PREVIOUS_COLOUR, PREVIOUS_SERIES, type ChartSeries } from './chart-data';
import type { OutcomeMetric } from './metrics';
import { presetOf, type DayRange } from './periods';
import type { ScopeOption } from './scopes';

// The words of Outcomes' controls and figures, chosen by its rules and written by i18next.
//
// The period menu names one day by its date, a preset by its name, else the days: "19 Nov 2026",
// "Last 30 days", "3 Mar 2026 – 19 Mar 2026". One day is never a preset, even All time on the
// organization's first.
export const periodLabelOf = (
  range: DayRange,
  today: string,
  historyFrom: string | null,
): string => {
  if (range.from === range.to) {
    return calendarDay(range.from, 'full');
  }
  const preset = presetOf(range, today, historyFrom);
  if (preset !== null) {
    return i18n.t(`outcomes:period.presets.${preset}` as const);
  }
  return i18n.t('outcomes:period.range', {
    from: calendarDay(range.from, 'full'),
    to: calendarDay(range.to, 'full'),
  });
};

// The viewer's own figures are "Me"; a scope with no name known yet, a dash.
export const scopeLabelOf = (option: ScopeOption): string => {
  if (option.scope === 'member' && option.id === null) {
    return i18n.t('outcomes:scope.me');
  }
  return option.name ?? i18n.t('ui:none');
};

export const metricLabelOf = (metric: OutcomeMetric): string =>
  i18n.t(`outcomes:metrics.${metric}` as const);

export const chartTitleOf = (metric: OutcomeMetric, bucket: PeriodBucket): string =>
  i18n.t(`outcomes:chart.title.${bucket}` as const, { metric: metricLabelOf(metric) });

// "Up 8%", "Down 6%", "No change"; and "· better" or "· worse" when it is, for the figure:
// in words, never by the colour alone.
export const changeLabelOf = (change: FigureChange): string => {
  const moved = i18n.t(`outcomes:change.${change.direction}` as const, {
    share: percent(change.ratio),
  });
  if (change.tone === 'neutral') {
    return moved;
  }
  return i18n.t(`outcomes:change.${change.tone}` as const, { change: moved });
};

const seriesLabelOf = (series: ChartSeries): string =>
  series === 'value'
    ? i18n.t('outcomes:chart.value')
    : i18n.t(`outcomes:chart.agents.${series}` as const);

// The chart's series as its legend and tooltip name them, in the theme's colours (D152).
export const chartConfigOf = (metric: OutcomeMetric): ChartConfig =>
  Object.fromEntries(
    barsOf(metric)
      .map((series): [string, ChartConfig[string]] => [
        series,
        { label: seriesLabelOf(series), color: colourOf(series) },
      ])
      .concat([
        [PREVIOUS_SERIES, { label: i18n.t('outcomes:chart.previous'), color: PREVIOUS_COLOUR }],
      ]),
  );
