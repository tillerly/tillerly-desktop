import { Injectable } from '@nestjs/common';
import type { StartedForTicket } from '../../../runs/runs.interface';
import type { TicketTracker } from '../../../connectors/trackers/ticket-tracker.port';
import type { TicketRunFacts } from '../../work.interface';
import { TicketBranchUtils } from './ticket-branch.utils';

// What a Delivery ticket knows of the planned ticket it implements, through the sessions on it.
@Injectable()
export class PlannedTicketUtils {
  constructor(private readonly branches: TicketBranchUtils) {}

  // A claim records the summary of the ticket its session was started for, when it claims that
  // one: of any other key the session knows nothing.
  summaryOf(key: string, startedFor: StartedForTicket | null): string | null {
    return startedFor?.key === key ? startedFor.summary : null;
  }

  // A claim records the ticket branch its session was given (D136), when it claims the ticket it was
  // started for: the existing branch chosen at Start, else a new one, as the session's job named it.
  // Of any other key it records none.
  branchOf(
    key: string,
    startedFor: StartedForTicket | null,
    tracker: TicketTracker | null,
  ): string | null {
    return startedFor?.key === key
      ? (startedFor.branch ?? this.branches.newBranchOf({ key, type: startedFor.type, tracker }))
      : null;
  }

  // When the Builder ticket of the session's plan started, when it claims the key it was started
  // for: what lets it take that key again once cancelled. A claim of any other key has none.
  builderStartOf(key: string, startedFor: StartedForTicket | null): Date | null {
    return startedFor?.key === key ? startedFor.builderStartedAt : null;
  }

  // The plan of the planned ticket the newest of its claiming sessions was started for.
  planOf(runs: readonly TicketRunFacts[]): string | null {
    const planned = runs.filter((run) => run.planId !== null);
    return (
      Array.from(planned).sort((a, b) => b.queuedAt.getTime() - a.queuedAt.getTime())[0]?.planId ??
      null
    );
  }
}
