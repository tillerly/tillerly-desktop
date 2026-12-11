import { useTranslation } from 'react-i18next';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { SwitchField } from '@tillerly/ui/molecules/SwitchField';
import { chartTitleOf } from '../labels';
import { OUTCOME_CHART_VIEWS, type OutcomeChartView, type OutcomesSearch } from '../search';
import { OutcomeChart } from './OutcomeChart';
import { OutcomePointsTable } from './OutcomePointsTable';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

interface OutcomeChartSectionProps {
  view: OutcomesView;
  search: OutcomesSearch;
  onPrevious: (previous: boolean) => void;
  onView: (view: OutcomeChartView) => void;
}

const CHART_VIEW = { chart: OutcomeChart, table: OutcomePointsTable } as const;

// The figure chosen across the page: its title by the granularity, the previous period's
// toggle, and Chart or Table.
export const OutcomeChartSection = ({
  view,
  search,
  onPrevious,
  onView,
}: OutcomeChartSectionProps) => {
  const { t } = useTranslation('outcomes');
  const Shown = CHART_VIEW[search.view];
  return (
    <section aria-labelledby="outcomes-chart" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="outcomes-chart" className="text-sm font-medium">
          {chartTitleOf(search.metric, view.bucket)}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <SwitchField
            label={t('chart.previous')}
            checked={search.previous}
            onCheckedChange={onPrevious}
          />
          <Segmented
            size="sm"
            label={t('chart.view.label')}
            value={search.view}
            options={OUTCOME_CHART_VIEWS.map((choice) => ({
              value: choice,
              label: t(`chart.view.${choice}`),
            }))}
            onChange={(value) => {
              const chosen = OUTCOME_CHART_VIEWS.find((choice) => choice === value);
              if (chosen !== undefined) {
                onView(chosen);
              }
            }}
          />
        </div>
      </div>
      <Shown view={view} metric={search.metric} previous={search.previous} />
    </section>
  );
};
