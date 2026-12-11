import { useTranslation } from 'react-i18next';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { isPublishing } from '../plan-status';
import {
  canPublish,
  publishBodyOf,
  publishConfirmLabelOf,
  publishDescriptionOf,
  publishLabelOf,
  publishTitleOf,
} from '../publishing';
import { usePublishPlan } from '../queries';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// Publish, at the foot of the detail pane, asks first: it writes the ticket trackers and the
// documentation, and names the ADRs and terms it leaves out when the documentation has no page for
// them. It spins while the plan is publishing, and a refusal is said under it.
export const PublishButton = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const publish = usePublishPlan();
  return (
    <div className="flex flex-col gap-1">
      <ConfirmButton
        className="w-full"
        busy={publish.isPending || isPublishing(plan)}
        disabled={!canPublish(plan)}
        title={publishTitleOf(plan)}
        description={publishDescriptionOf(plan)}
        confirmLabel={t(publishConfirmLabelOf(plan))}
        onConfirm={() => publish.mutate({ id: plan.id, body: publishBodyOf(plan) })}
      >
        {publishLabelOf(plan)}
      </ConfirmButton>
      <ErrorNotice error={publish.error} />
    </div>
  );
};
