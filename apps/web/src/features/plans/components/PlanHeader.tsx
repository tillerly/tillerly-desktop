import type { ReactNode } from 'react';
import { isHolderPlan } from '../holder';
import { planMetaOf } from '../plan-header';
import { PlanMenu } from './PlanMenu';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

interface PlanHeaderProps {
  plan: PlanDetailView;
  // The button that opens the detail pane when it is a sheet; nothing when it is beside the page.
  details: ReactNode;
}

// What the planner cost: none on a plan that only holds its ticket, which no planner answers (D228).
const PlannerCost = ({ plan }: { plan: PlanDetailView }) => {
  if (isHolderPlan(plan)) {
    return null;
  }
  return <span className="font-mono text-xs text-text-3">{planMetaOf(plan)}</span>;
};

// The header of a plan's page, 52 px (design/dashboard/01-PRINCIPLES.md §1): its title, its
// repositories and what the planner cost, and its menu.
export const PlanHeader = ({ plan, details }: PlanHeaderProps) => (
  <header className="flex min-h-13 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b px-6 py-2">
    {/* At least a phrase wide: on a phone its facts and its actions go under it. */}
    <h1 className="min-w-48 flex-1 truncate text-lg font-semibold tracking-tight">{plan.title}</h1>
    <PlannerCost plan={plan} />
    {details}
    <PlanMenu plan={plan} />
  </header>
);
