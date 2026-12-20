import type { Prisma } from '../../generated/prisma/client';
import type {
  actorConfigurationSelect,
  plannableRunSelect,
  previousSessionSelect,
  runActorSelect,
  runningRunSelect,
} from '../plannable-run.mapper';
import type { queuedRunSelect, runEventSelect, runStatusOfSelect } from '../run-lifecycle.mapper';
import type {
  planActiveRunSelect,
  plannerTurnSelect,
  planWorkRunSelect,
  startedForSelect,
  ticketRunSelect,
} from '../run-plan-work.mapper';
import type {
  runHostSelect,
  runLogSelect,
  runSpanSelect,
  waitingReasonSelect,
  runViewSelect,
  ticketRunFactSelect,
  activeTicketRunSelect,
  triageRunSelect,
} from '../views/run-view.mapper';

export type ActorRow = Prisma.ActorGetPayload<{ select: typeof runActorSelect }>;

export type ActorConfigurationRow = Prisma.ActorConfigurationGetPayload<{
  select: typeof actorConfigurationSelect;
}>;

export type PreviousSessionRow = Prisma.RunGetPayload<{ select: typeof previousSessionSelect }>;

export type PlannableRunRow = Prisma.RunGetPayload<{ select: typeof plannableRunSelect }>;

export type StartedForRow = Prisma.RunGetPayload<{ select: typeof startedForSelect }>;

export type RunViewRow = Prisma.RunGetPayload<{ select: typeof runViewSelect }>;

export type TriageRunRow = Prisma.RunGetPayload<{ select: typeof triageRunSelect }>;

export type RunEventRow = Prisma.RunGetPayload<{ select: typeof runEventSelect }>;

export type QueuedRunRow = Prisma.RunGetPayload<{ select: typeof queuedRunSelect }>;

export type RunLogRow = Prisma.RunLogGetPayload<{ select: typeof runLogSelect }>;

export type RunHostRow = Prisma.RunHostGetPayload<{ select: typeof runHostSelect }>;

export type TicketRunRow = Prisma.RunGetPayload<{ select: typeof ticketRunSelect }>;

export type PlanActiveRunRow = Prisma.RunGetPayload<{ select: typeof planActiveRunSelect }>;

// The sum of the sessions' costs by the plan, or the plan ticket, they ran for: a row of a groupBy.
export type PlanCostRow = { planId: string | null; _sum: { costUsd: number | null } };
export type PlanTicketCostRow = { planTicketId: string | null; _sum: { costUsd: number | null } };

// What the facts of a list of plans are built from: their active sessions, in the order a plan's is
// chosen, and the two sums (planRunFactsOf).
export type PlanRunFactsRows = {
  active: PlanActiveRunRow[];
  planning: PlanCostRow[];
  implementation: PlanTicketCostRow[];
};

export type PlanWorkRunRow = Prisma.RunGetPayload<{ select: typeof planWorkRunSelect }>;

export type PlannerTurnRow = Prisma.PlanGetPayload<{ select: typeof plannerTurnSelect }>;

export type RunningRunRow = Prisma.RunGetPayload<{ select: typeof runningRunSelect }>;

export type RunStatusOfRow = Prisma.RunGetPayload<{ select: typeof runStatusOfSelect }>;

export type TicketRunFactRow = Prisma.RunGetPayload<{ select: typeof ticketRunFactSelect }>;

export type ActiveTicketRunRow = Prisma.RunGetPayload<{ select: typeof activeTicketRunSelect }>;

export type RunSpanRow = Prisma.RunGetPayload<{ select: typeof runSpanSelect }>;

export type WaitingReasonRow = Prisma.RunGetPayload<{ select: typeof waitingReasonSelect }>;
