import type { OutcomeMetric } from '../metrics';
import type { OutcomeChartView, OutcomesSearch } from '../search';
import { OutcomeBreakdown } from './OutcomeBreakdown';
import { OutcomeChartSection } from './OutcomeChartSection';
import { OutcomeTiles } from './OutcomeTiles';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

interface OutcomesFiguresProps {
  view: OutcomesView;
  search: OutcomesSearch;
  onMetric: (metric: OutcomeMetric) => void;
  onPrevious: (previous: boolean) => void;
  onView: (view: OutcomeChartView) => void;
}

// The tiles, the chart of the one chosen across the page, the breakdown under it.
export const OutcomesFigures = ({
  view,
  search,
  onMetric,
  onPrevious,
  onView,
}: OutcomesFiguresProps) => (
  <div className="flex flex-col gap-6">
    <OutcomeTiles view={view} metric={search.metric} onMetric={onMetric} />
    <OutcomeChartSection view={view} search={search} onPrevious={onPrevious} onView={onView} />
    <OutcomeBreakdown view={view} search={search} />
  </div>
);
