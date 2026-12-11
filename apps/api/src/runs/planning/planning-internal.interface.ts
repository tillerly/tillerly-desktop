import type { TicketTracker } from '../../connectors/trackers/ticket-tracker.port';
import type { ProjectRecord } from '../../projects/projects.interface';
import type { TicketRecord } from '../../work/work.interface';
import type { PlannableRun } from '../runs.interface';
import type { TargetTicket } from '../runs.types';

// What the planning of a session reads alone, never the dashboard: interfaces that carry the ticket
// tracker's port, which no contract may import (D177). They stay out of planning.interface.ts,
// which @tillerly/contracts exports.

// A project session's run, its project and the ticket it is started for: what its workspace is made of.
export interface SessionWorkspaceInput {
  run: PlannableRun;
  project: ProjectRecord;
  target: TargetTicket | null;
  // The tracker of the project's Tickets, resolved once for the session; null for none.
  tracker: TicketTracker | null;
}

// What the tickets of a resolver session are read from: the open tickets of its member on its project,
// its slot, the ticket it is started for, and the prefix of that one's branch.
export interface SessionTicketsInput {
  slot: number;
  open: readonly TicketRecord[];
  target: TargetTicket | null;
  // The tracker of the project's Tickets, which makes a key a branch's segment; null for none,
  // whose keys are segments as they are.
  tracker: TicketTracker | null;
  // The project's base branch, which no ticket of the job is on (D136).
  baseBranch: string | null;
}
