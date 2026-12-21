import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';
import type { GroupKey } from '@/lib/i18n/keys';

// The plan of a ticket started without a plan in the Builder only holds it: no planner to write to,
// nothing to publish or to implement from it — the Builder runs its ticket.
export const isHolderPlan = ({ builderTicket }: Pick<PlanSummaryView, 'builderTicket'>): boolean =>
  builderTicket?.startedWithoutPlan === true;

// What its header calls its repositories: the planner's, or, on a plan that only holds its ticket,
// its own — no planner reads them.
export const repositoriesTitleOf = (
  plan: Pick<PlanSummaryView, 'builderTicket'>,
): GroupKey<'plans', 'repositories'> =>
  isHolderPlan(plan) ? 'repositories.holder' : 'repositories.title';

// Whether its owner may add a repository: never to a plan that only holds its ticket, which no
// planner reads.
export const addsRepositories = (
  plan: Pick<PlanSummaryView, 'builderTicket'>,
  mine: boolean,
): boolean => mine && !isHolderPlan(plan);
