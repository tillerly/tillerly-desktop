import { Navigate } from 'react-router';
import { Async } from '@tillerly/ui/organisms/Async';
import { firstPlanOf } from './plan-groups';
import { NEW_PLAN_PATH, planPath } from '@/lib/pages/paths/plans';
import { usePlans } from './queries';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Where /plans goes once the plans are read: the first that needs the member (D146), else the
// newest; with none, the form of a new plan.
const FirstPlan = ({ plans }: { plans: PlanSummaryView[] }) => {
  const first = firstPlanOf(plans);
  return (
    <Navigate to={inShownTenant(first === null ? NEW_PLAN_PATH : planPath(first.id))} replace />
  );
};

// /plans: no page of its own — the plans are in the sidebar; it opens one of them.
export const PlansPage = () => {
  const plans = usePlans();
  return <Async query={plans}>{(list) => <FirstPlan plans={list} />}</Async>;
};
