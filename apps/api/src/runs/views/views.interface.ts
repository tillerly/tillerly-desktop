import type { ActorType } from '../../actors/actors.types';
import type { PageQuery, PeriodName } from '../../common/common.types';
import type { MemberStay, PeriodWindow } from '../../common/common.interface';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { RunBlockedCode } from '../runs.types';

// The version a run ran, as its view names it.
export interface RunPromptVersionRef {
  promptId: string;
  name: string;
  number: number;
}

// What a run's view says of its prompt is read from (RunPromptUtils.viewOf).
export interface RunPromptFacts {
  version: RunPromptVersionRef | null;
  // It ran a first-version Custom prompt.
  firstVersion: boolean;
  coreRevision: string | null;
  instructionsRevision: string | null;
}

export interface RunFilter extends PageQuery {
  actorType?: ActorType;
  slot?: number;
  projectId?: string;
  planId?: string;
  ticketKey?: string;
  status?: RunStatus;
  // The viewer's own sessions only.
  mine?: boolean;
}

export interface LogsFilter {
  runId: string;
  afterSeq: number;
  limit: number;
}

// What the runs of one actor cost in a window, as the database sums them: an actor of the
// organization by its type.
export interface ActorCost {
  type: ActorType;
  costUsd: number | null;
}

// The sums of the cost windows, as the database answers them, for the mapper to build the view.
export interface CostSums {
  today: { costUsd: number | null; runs: number };
  last7Days: number | null;
  last30Days: number | null;
  total: number | null;
  last7DaysByActor: readonly ActorCost[];
}

export interface CostWindows {
  startOfToday: Date;
  weekAgo: Date;
  monthAgo: Date;
}

// What Outcomes asks of the sessions over a window (D149): who is counted in which group, from when to
// when, and the endings that are interruptions — the guardrail's, not the runs'.
export interface SpendQuery {
  window: PeriodWindow;
  stays: readonly MemberStay[];
  interruptedEndings: readonly string[];
}

// The sessions that finished in a group's period and bucket — or over the whole period, its bucket
// null — of one agent: what they cost, how many, how many were interrupted.
export interface SpendRow {
  group: string;
  period: PeriodName;
  bucket: string | null;
  agent: ActorType;
  costUsd: number;
  sessions: number;
  interrupted: number;
}

// What links a session to Builder tickets — those Outcomes reads, those the Builder shows —: the plans
// of their own, the planned tickets they are, and their keys, which their follow-up sessions name.
export interface BuilderTicketRunRefs {
  planIds: string[];
  planTicketIds: string[];
  keys: string[];
}

// A session of one of those Builder tickets, with what links it to its ticket: its plan (a planner's,
// a publisher's), its planned ticket and that ticket's plan (a resolver's), the key it follows up.
export interface TicketRunFact {
  costUsd: number | null;
  planId: string | null;
  planTicketId: string | null;
  planTicketPlanId: string | null;
  followUpKey: string | null;
}

// A queued or running session of one of those Builder tickets (the Builder's view, D219): its actor,
// which names the Step it moves, its status, why it waits, and the same links as TicketRunFact's.
export interface ActiveTicketRun {
  actorType: ActorType;
  status: RunStatus;
  blockedReason: string | null;
  planId: string | null;
  planTicketId: string | null;
  planTicketPlanId: string | null;
  followUpKey: string | null;
}

// Why a queued session of the member's waits (the overview's alerts, D70): the sentence stored
// when it was prepared, and its code — null for one stored with no code.
export interface WaitingReason {
  reason: string;
  code: RunBlockedCode | null;
}

// When a session started and ended, and whose it is: where a wait for its Runner ends (D150).
export interface RunSpan {
  id: string;
  memberId: string;
  startedAt: Date | null;
  finishedAt: Date | null;
}
