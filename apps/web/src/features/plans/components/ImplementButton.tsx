import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { implementHintOf, implementLabelOf, isImplementable } from '../publishing';
import { useImplementPlan } from '../queries';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// Implement, at the foot of the detail pane once every draft is published, asks nothing: each
// ticket starts when its blockers are merged. A refusal is said under it.
export const ImplementButton = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const implement = useImplementPlan();
  return (
    <div className="flex flex-col gap-1">
      <BusyButton
        className="w-full"
        busy={implement.isPending}
        disabled={!isImplementable(plan)}
        title={t(implementHintOf(plan))}
        onClick={() => implement.mutate(plan.id)}
      >
        {t(implementLabelOf(plan))}
      </BusyButton>
      <ErrorNotice error={implement.error} />
    </div>
  );
};
