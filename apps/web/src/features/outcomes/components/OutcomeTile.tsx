import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';
import { cn } from '@tillerly/ui/lib/utils';
import { changeOf } from '../change';
import { tileHintOf } from '../figures';
import { metricLabelOf } from '../labels';
import { betterOf, figureOf, formatFigure, type OutcomeMetric } from '../metrics';
import { FigureChangeLine } from './FigureChangeLine';

interface OutcomeTileProps {
  metric: OutcomeMetric;
  view: OutcomesView;
  pressed: boolean;
  onPress: (metric: OutcomeMetric) => void;
}

// A figure's tile: its total over the period and its change on the previous one; pressed, it
// is the figure the chart shows.
export const OutcomeTile = ({ metric, view, pressed, onPress }: OutcomeTileProps) => {
  const current = figureOf(metric, view.current.totals);
  const hint = tileHintOf(metric, view);
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPress(metric)}
      className={cn(
        'flex min-w-0 flex-col items-start gap-1 rounded-xl border bg-card p-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50',
        pressed && 'border-foreground',
      )}
    >
      <span className="text-xs text-muted-foreground">{metricLabelOf(metric)}</span>
      <span className="font-mono text-xl tabular-nums">{formatFigure(metric, current)}</span>
      <FigureChangeLine
        change={changeOf(current, figureOf(metric, view.previous.totals), betterOf(metric))}
      />
      {hint !== null && <span className="text-2xs text-muted-foreground">{hint}</span>}
    </button>
  );
};
