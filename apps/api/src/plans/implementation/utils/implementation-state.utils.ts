import { Injectable } from '@nestjs/common';
import type { TicketRecord } from '../../../work/work.interface';
import type { PlanTicketRecord } from '../../plans.interface';
import type { ImplementationState, ImplementationSnapshot } from '../../plans.types';
import type {
  ImplementationInput,
  PlanTicketImplementationFacts,
} from '../implementation.interface';

// A session of the ticket is queued or running, and its state says which.
const hasActiveRun = (input: ImplementationInput): boolean =>
  input.lastRunStatus === 'queued' || input.lastRunStatus === 'running';
const activeRunState = (input: ImplementationInput): ImplementationState =>
  input.lastRunStatus === 'running' ? 'running' : 'queued';

// Where a planned ticket is: the first rule that holds names its state, and the last always holds.
const RULES: readonly (readonly [
  (input: ImplementationInput, waiting: boolean) => boolean,
  (input: ImplementationInput) => ImplementationState,
])[] = [
  [(input) => !input.ticketKey, () => 'draft'],
  // Its Builder ticket was cancelled (D80): the resolvers' ticket, if any, is cancelled too.
  [(input) => input.withdrawn, () => 'cancelled'],
  // Started again after its Builder ticket was cancelled (D80): its resolvers' ticket stays cancelled
  // until the session queued takes it again.
  [(input) => input.trackedStatus === 'cancelled' && hasActiveRun(input), activeRunState],
  // A ticket a resolver holds is followed as one of theirs.
  [(input) => input.trackedStatus !== null, (input) => input.trackedStatus ?? 'draft'],
  [hasActiveRun, activeRunState],
  // A session ended without claiming the ticket: retrying is the human's call.
  [(input) => input.lastRunStatus !== null, () => 'failed'],
  [(input) => !input.requested, () => 'not_requested'],
  [(_input, waiting) => waiting, () => 'waiting'],
  [() => true, () => 'ready'],
];

// Where a planned ticket's implementation is: the input of its state (`inputOf`, its resolvers'
// ticket by key, `trackedOf`), the rule table of its state and what it waits for (`stateOf`), and
// how many of a plan's tickets are merged (`mergedCountOf`).
@Injectable()
export class ImplementationStateUtils {
  // What the state of a planned ticket is derived from: its key, the plan's request, its withdraw,
  // its resolvers' ticket and last session, and its blockers' tickets (a blocker not published yet
  // named T<N>).
  inputOf({
    plan,
    ticket,
    tracked,
    lastRunStatus,
  }: PlanTicketImplementationFacts): ImplementationInput {
    return {
      ticketKey: ticket.ticketKey,
      requested: Boolean(plan.implementationRequestedAt),
      withdrawn: ticket.implementationWithdrawnAt !== null,
      trackedStatus: this.trackedOf(ticket, tracked)?.status ?? null,
      lastRunStatus,
      blockers: ticket.blockedBy.map((blockerId) => {
        const blocker = plan.tickets.find((candidate) => candidate.id === blockerId);
        return {
          ticketKey: blocker?.ticketKey ?? (blocker ? `T${blocker.position}` : null),
          trackedStatus: this.trackedOf(blocker, tracked)?.status ?? null,
        };
      }),
    };
  }

  // The resolvers' ticket of a published planned ticket, by its key: one ticket in the organization
  // (D61), on whichever member's project holds it.
  trackedOf(
    ticket: Pick<PlanTicketRecord, 'ticketKey'> | undefined,
    tracked: readonly TicketRecord[],
  ): TicketRecord | null {
    return (
      (ticket?.ticketKey && tracked.find((candidate) => candidate.key === ticket.ticketKey)) || null
    );
  }

  // How many of a plan's tickets the resolvers merged: by the status of each one's resolvers'
  // ticket, as its state reads it.
  mergedCountOf(
    tickets: readonly Pick<PlanTicketRecord, 'ticketKey'>[],
    tracked: readonly TicketRecord[],
  ): number {
    return tickets.filter((ticket) => this.trackedOf(ticket, tracked)?.status === 'merged').length;
  }

  stateOf(input: ImplementationInput): ImplementationSnapshot {
    const waitingFor = input.blockers
      .filter((blocker) => blocker.trackedStatus !== 'merged')
      .map((blocker, index) => blocker.ticketKey ?? `blocker ${index + 1}`);
    const rule = RULES.find(([holds]) => holds(input, waitingFor.length > 0));
    return { state: rule ? rule[1](input) : 'ready', waitingFor };
  }
}
