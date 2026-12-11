import { Injectable } from '@nestjs/common';
import type { SessionTicket } from '@tillerly/runner/protocol/projects/projects.interface';
import { sessionTicketSchema } from '@tillerly/runner/protocol/projects/projects.validators';
import { TicketBranchUtils } from '../../../work/tickets/utils/ticket-branch.utils';
import type { TargetTicket } from '../../runs.types';
import type { PlanTicketType } from '../../../plans/plans.types';
import type { TicketTracker } from '../../../connectors/trackers/ticket-tracker.port';
import type { SessionTicketsInput } from '../planning-internal.interface';

// The tickets a resolver session may open and push (D86): the open tickets its slot holds with a
// branch, and the ticket it is started for, with the branch it recorded or was chosen at Start, else a
// new one (TicketBranchUtils, D136). Read when the session is planned, because its sandbox names their
// protected files when it starts: a ticket the session starts tracking meanwhile gets its repository
// in its next session. A ticket whose key or branch the job could not carry (`sessionTicketSchema`),
// or on the project's base branch, which the Runner would refuse the job for, is none of them; nor is
// the ticket it is started for on a branch chosen at Start while the base branch is unknown, which no
// branch could be told apart from.
@Injectable()
export class SessionTicketsUtils {
  constructor(private readonly branches: TicketBranchUtils) {}

  of({ slot, open, target, tracker, baseBranch }: SessionTicketsInput): SessionTicket[] {
    const held = open
      .filter((ticket) => ticket.slot === slot)
      .flatMap(({ key, branch }) => (branch ? [{ key, branch }] : []));
    const started = (target && !held.some(({ key }) => key === target.key) ? [target] : []).filter(
      (ticket) => baseBranch !== null || this.chosenBranchOf(ticket) === null,
    );
    return held
      .concat(
        started.map((ticket) => ({ key: ticket.key, branch: this.branchOf(ticket, tracker) })),
      )
      .filter((ticket) => sessionTicketSchema.safeParse(ticket).success)
      .filter((ticket) => ticket.branch !== baseBranch);
  }

  private branchOf(target: TargetTicket, tracker: TicketTracker | null): string {
    return (
      this.recordedBranchOf(target) ??
      this.branches.newBranchOf({ key: target.key, type: this.typeOf(target), tracker })
    );
  }

  // The branch a resumed ticket recorded, or the one chosen at Start for a planned one; the others it
  // is started for record none the session holds.
  private recordedBranchOf(target: TargetTicket): string | null {
    return 'branch' in target ? target.branch : null;
  }

  // The existing branch chosen at Start for a planned ticket; none for any other.
  private chosenBranchOf(target: TargetTicket): string | null {
    return 'planTitle' in target ? target.branch : null;
  }

  // The type of its ticket, which names a new branch's prefix: none for a review or a fix of the build.
  private typeOf(target: TargetTicket): PlanTicketType | null {
    return 'type' in target ? target.type : null;
  }
}
