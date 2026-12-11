import { Injectable } from '@nestjs/common';
import type { PlanRecord, PlanTicketRecord } from '../../plans.interface';
import type {
  ExistingTicketPlacement,
  TicketFactsInput,
  TicketLanding,
  TicketPlacement,
  TicketSaveFacts,
} from '../drafts.interface';

// Positions are always 1..n: T<N>, the order of work. A ticket saved at a position pushes the ones
// at or after it one step later; the others keep their order.
@Injectable()
export class TicketOrderUtils {
  factsOf({ plan, id, input }: TicketFactsInput): TicketSaveFacts {
    const existing = id ? plan.tickets.find((ticket) => ticket.id === id) : undefined;
    const others = plan.tickets.filter((ticket) => ticket.id !== id);
    const position = Math.min(
      Math.max(input.position ?? existing?.position ?? others.length + 1, 1),
      others.length + 1,
    );
    const landings = this.landingsOf(others, position);
    const blockers = landings
      .filter(({ ticket }) => input.blockedBy.includes(ticket.id))
      .map(({ ticket, position: landsAt }) => ({ id: ticket.id, position: landsAt }));
    const earlyDependents = id
      ? landings
          .filter(
            ({ ticket, position: landsAt }) => ticket.blockedBy.includes(id) && landsAt <= position,
          )
          .map(({ ticket }) => ticket)
      : [];
    return {
      plan,
      id,
      existing,
      input,
      others,
      position,
      unknownBlockers: input.blockedBy.filter(
        (blockerId) => !others.some((ticket) => ticket.id === blockerId),
      ),
      blockers,
      earlyDependents,
    };
  }

  // Where every ticket lands once one is saved at a position: 1..n again, the saved one included.
  placementsOf({ plan, others, position }: TicketSaveFacts): TicketPlacement[] {
    const entries = [
      ...this.landingsOf(others, position).map(({ ticket, position: landsAt }) => ({
        id: ticket.id,
        position: landsAt,
      })),
      { id: null, position },
    ].sort((a, b) => a.position - b.position);
    return entries.map((entry, index) => ({
      id: entry.id,
      position: index + 1,
      changed: entry.id !== null && this.movesPublished(plan, entry.id, index + 1),
    }));
  }

  // Where the others land once one ticket is deleted.
  placementsAfterDelete(plan: PlanRecord, deletedId: string): ExistingTicketPlacement[] {
    return plan.tickets
      .filter((ticket) => ticket.id !== deletedId)
      .map((ticket, index) => ({
        id: ticket.id,
        position: index + 1,
        changed: this.movesPublished(plan, ticket.id, index + 1),
      }));
  }

  // A published ticket whose T<N> moves has a new Jira summary.
  movesPublished(plan: PlanRecord, ticketId: string, newPosition: number): boolean {
    const before = plan.tickets.find((candidate) => candidate.id === ticketId);
    return Boolean(before?.ticketKey) && before?.position !== newPosition;
  }

  // The others numbered 1..n-1 in their order, as if the saved ticket had left its place, then
  // pushed one step later from the saved position on. Shifting their old positions instead would
  // count the saved ticket's own place twice: moved down, it would land one place too early.
  private landingsOf(others: PlanTicketRecord[], savedAt: number): TicketLanding[] {
    return [...others]
      .sort((a, b) => a.position - b.position)
      .map((ticket, index) => ({ ticket, position: index + 1 >= savedAt ? index + 2 : index + 1 }));
  }
}
