import type { TicketTracker } from '../connectors/trackers/ticket-tracker.port';
import type { PlanTicketType } from '../plans/plans.types';
import type { StartedForTicket } from '../runs/runs.interface';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { OwnTicketRef } from './work.interface';

// What the work module reads alone, never the dashboard: interfaces that carry the ticket tracker's
// port, which no contract may import (D177). They stay out of work.interface.ts, which
// @tillerly/contracts exports.

export interface ClaimInput extends OwnTicketRef {
  runId: string;
  // The run's owner: a ticket it claims is theirs.
  owner: OwnerRef;
  // The ticket the claiming session was started for: its summary and its branch are recorded when it
  // is this one.
  startedFor: StartedForTicket | null;
  // The tracker of the project's Tickets, which makes the ticket's key a new branch's segment;
  // null for none.
  tracker: TicketTracker | null;
}

// What a new ticket branch is made of (D136): the ticket's key, its type when the session knows it,
// and the tracker that makes the key a branch's segment.
export interface NewBranchInput {
  key: string;
  type: PlanTicketType | null;
  tracker: TicketTracker | null;
}
