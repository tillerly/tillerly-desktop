import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@tillerly/ui/atoms/chart';
import {
  barsOf,
  bucketLabel,
  legendShown,
  pointsOf,
  previousSeriesOf,
  radiusOf,
  seriesRankOf,
} from '../chart-data';
import { chartConfigOf } from '../labels';
import { formatFigure, type OutcomeMetric } from '../metrics';
import { TooltipFigure } from './TooltipFigure';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

interface OutcomeChartProps {
  view: OutcomesView;
  metric: OutcomeMetric;
  previous: boolean;
}

// The chart of the figure chosen: a bar per bucket, Spent stacked by agent, the previous period
// dashed when asked.
export const OutcomeChart = ({ view, metric, previous }: OutcomeChartProps) => {
  const bars = barsOf(metric);
  return (
    <ChartContainer config={chartConfigOf(metric)} className="aspect-auto h-72 w-full">
      <ComposedChart data={pointsOf(view, metric)} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="start"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
          tickFormatter={(start: string) => bucketLabel(start, view.bucket)}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={72}
          tickFormatter={(value: number) => formatFigure(metric, value)}
        />
        <ChartTooltip
          itemSorter={(item) => seriesRankOf(String(item.dataKey))}
          content={
            <ChartTooltipContent
              labelFormatter={(start) => bucketLabel(String(start), view.bucket)}
              formatter={(value, name) => (
                <TooltipFigure metric={metric} series={String(name)} value={value} />
              )}
            />
          }
        />
        {bars.map((series, index) => (
          <Bar
            key={series}
            dataKey={series}
            stackId="figure"
            fill={`var(--color-${series})`}
            radius={radiusOf(index, bars.length)}
          />
        ))}
        {previousSeriesOf(previous).map((series) => (
          <Line
            key={series}
            dataKey={series}
            type="linear"
            stroke={`var(--color-${series})`}
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
          />
        ))}
        {legendShown(metric, previous) && (
          <ChartLegend
            itemSorter={(item) => seriesRankOf(String(item.dataKey))}
            content={<ChartLegendContent />}
          />
        )}
      </ComposedChart>
    </ChartContainer>
  );
};
