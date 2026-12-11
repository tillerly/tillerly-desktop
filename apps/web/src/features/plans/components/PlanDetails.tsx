import { useTranslation } from 'react-i18next';
import { count, dollar } from '@tillerly/ui/lib/format/format';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { turnsOf } from '../plan-tabs';
import { PlanSettingsTab } from './PlanSettingsTab';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The Details tab: the plan — its form for its owner, what it says for a colleague —, then its
// turns and what it cost. Its repositories are the chips under the page's title.
export const PlanDetails = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  return (
    <div className="flex flex-col gap-6">
      <PlanSettingsTab plan={plan} />
      <FactRows
        facts={[
          { label: t('details.turns'), value: count(turnsOf(plan)), mono: true },
          { label: t('details.planning'), value: dollar(plan.planningCostUsd), mono: true },
          {
            label: t('details.implementation'),
            value: dollar(plan.implementationCostUsd),
            mono: true,
          },
        ]}
      />
    </div>
  );
};
