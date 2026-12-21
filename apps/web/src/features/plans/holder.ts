import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

// The plan of a ticket started without a plan in the Builder only holds it: no planner to write to,
// nothing to publish or to implement from it — the Builder runs its ticket.
export const isHolderPlan = ({ builderTicket }: Pick<PlanSummaryView, 'builderTicket'>): boolean =>
  builderTicket?.startedWithoutPlan === true;
