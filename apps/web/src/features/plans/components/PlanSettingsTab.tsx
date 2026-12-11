import type { ComponentType } from 'react';
import { useIsMine } from '@/features/members';
import { PlanFacts } from './PlanFacts';
import { PlanSettings } from './PlanSettings';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The Plan tab by whose the plan is: its form for its owner, what it says for a
// colleague.
const PLAN_TAB_OF: Record<`${boolean}`, ComponentType<{ plan: PlanDetailView }>> = {
  true: PlanSettings,
  false: PlanFacts,
};

export const PlanSettingsTab = ({ plan }: { plan: PlanDetailView }) => {
  const Content = PLAN_TAB_OF[`${useIsMine()(plan.owner)}`];
  return <Content plan={plan} />;
};
