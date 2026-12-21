import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { isHolderPlan } from '../holder';
import { failedCountOf, footActionOf, publishNoteOf, type PlanFootAction } from '../publishing';
import { ImplementButton } from './ImplementButton';
import { PublishButton } from './PublishButton';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// What Publish left as drafts, once it failed for some: each says why in its card.
const FailedLine = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const failed = failedCountOf(plan);
  if (failed === 0) {
    return null;
  }
  return <p className="text-xs text-destructive">{t('plan.publish.failed', { count: failed })}</p>;
};

const PublishFoot = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  return (
    <>
      <PublishButton plan={plan} />
      <FailedLine plan={plan} />
      <p className="text-center text-xs text-text-3">{t(publishNoteOf(plan))}</p>
    </>
  );
};

const FOOT_OF: Record<PlanFootAction, ComponentType<{ plan: PlanDetailView }>> = {
  publish: PublishFoot,
  implement: ImplementButton,
};

// The foot of the detail pane, its owner's only: Publish, with what it writes and the
// promise that nothing leaves before it; once every draft is published, Implement. None on the plan
// of a ticket started without a plan: the Builder runs its ticket.
export const PlanFoot = ({ plan }: { plan: PlanDetailView }) => {
  const mine = useIsMine()(plan.owner);
  if (!mine || isHolderPlan(plan)) {
    return null;
  }
  const Action = FOOT_OF[footActionOf(plan)];
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t p-4">
      <Action plan={plan} />
    </div>
  );
};
