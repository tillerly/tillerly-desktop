import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { TicketRecord } from '../../work/work.interface';
import type { TicketStatus } from '../../work/work.types';
import type { PlanRecord, PlanTicketRecord } from '../plans.interface';

export interface ImplementationInput {
  ticketKey: string | null;
  requested: boolean;
  // Its Builder ticket was cancelled (D80).
  withdrawn: boolean;
  trackedStatus: TicketStatus | null;
  lastRunStatus: RunStatus | null;
  blockers: { ticketKey: string | null; trackedStatus: TicketStatus | null }[];
}

export interface ImplementationRequest {
  planId: string;
  ticketId: string;
}

// What a planned ticket's implementation is read from: its plan, the ticket, the resolvers' tickets
// of the plan's published ones, and the status of its last session (null for none).
export interface PlanTicketImplementationFacts {
  plan: PlanRecord;
  ticket: PlanTicketRecord;
  tracked: readonly TicketRecord[];
  lastRunStatus: RunStatus | null;
}
