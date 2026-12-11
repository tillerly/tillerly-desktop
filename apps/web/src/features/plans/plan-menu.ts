import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

// What the menu of a plan's header offers: Reassign for whoever may; for its owner, Delete
// — or, for the plan of a Builder ticket, the way to cancel it there, as its plan goes only with it.

export type PlanRemoval = 'delete' | 'inBuilder' | 'none';

export interface PlanMenu {
  reassign: boolean;
  removal: PlanRemoval;
}

const removalOf = (plan: Pick<PlanSummaryView, 'builderTicket'>, mine: boolean): PlanRemoval => {
  if (!mine) {
    return 'none';
  }
  return plan.builderTicket === null ? 'delete' : 'inBuilder';
};

export const planMenuOf = (
  plan: Pick<PlanSummaryView, 'reassignable' | 'builderTicket'>,
  mine: boolean,
): PlanMenu => ({ reassign: plan.reassignable, removal: removalOf(plan, mine) });

// No menu when it would offer nothing.
export const isMenuEmpty = ({ reassign, removal }: PlanMenu): boolean =>
  !reassign && removal === 'none';
