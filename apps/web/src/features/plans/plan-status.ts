import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';

// Which actor's session on a plan is a planner turn: the planner's; the publisher's session is not
// one. A table over the actors, so that a new one does not compile until it is said.
const IS_PLANNER_TURN: Record<ActorType, boolean> = {
  planner: true,
  publisher: false,
  triage: false,
  resolver: false,
};

// Where a plan's session stands: its planner turn, queued or running, and whether the publisher is
// publishing it.
//
// The planner turn of a plan, queued or running.
export const plannerRunOf = ({
  activeRun,
}: Pick<PlanSummaryView, 'activeRun'>): PlanActiveRun | null =>
  activeRun && IS_PLANNER_TURN[activeRun.actorType] ? activeRun : null;

// While the publisher writes, no draft changes (CONTEXT.md, Plan): the drafts offer no edit.
export const isPublishing = ({ status }: Pick<PlanSummaryView, 'status'>): boolean =>
  status === 'publishing';
