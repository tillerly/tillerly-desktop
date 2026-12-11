import type { TooltipValueType } from 'recharts';
import { tooltipValueOf } from '../chart-data';
import { chartConfigOf } from '../labels';
import type { OutcomeMetric } from '../metrics';

interface TooltipFigureProps {
  metric: OutcomeMetric;
  series: string;
  value: TooltipValueType | undefined;
}

// A series' line in the chart's tooltip: its colour, its name and its figure, written as the tile
// writes it.
export const TooltipFigure = ({ metric, series, value }: TooltipFigureProps) => {
  const config = chartConfigOf(metric)[series];
  return (
    <div className="flex w-full items-center gap-2">
      <span
        aria-hidden
        className="size-2.5 shrink-0 rounded-xs"
        style={{ backgroundColor: `var(--color-${series})` }}
      />
      <span className="text-muted-foreground">{config?.label}</span>
      <span className="ml-auto font-mono font-medium tabular-nums">
        {tooltipValueOf(metric, value)}
      </span>
    </div>
  );
};
