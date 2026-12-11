import { useTranslation } from 'react-i18next';
import { OUTCOME_METRICS, type OutcomeMetric } from '../metrics';
import { OutcomeTile } from './OutcomeTile';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

interface OutcomeTilesProps {
  view: OutcomesView;
  metric: OutcomeMetric;
  onMetric: (metric: OutcomeMetric) => void;
}

// The figures over the period, four a row wide and two narrow (the brief).
export const OutcomeTiles = ({ view, metric, onMetric }: OutcomeTilesProps) => {
  const { t } = useTranslation('outcomes');
  return (
    <div
      role="group"
      aria-label={t('tiles.label')}
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {OUTCOME_METRICS.map((shown) => (
        <OutcomeTile
          key={shown}
          metric={shown}
          view={view}
          pressed={shown === metric}
          onPress={onMetric}
        />
      ))}
    </div>
  );
};
