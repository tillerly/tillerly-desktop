import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { CLOSED_TICKET_STATUSES } from '../../work.constants';
import { TicketCancelled, TicketHeldByAnother, TicketNotTracked } from '../../work.errors';
import type {
  ClaimResult,
  HolderRelation,
  ImplementationStartFacts,
  TicketAsker,
  TicketHoldingFacts,
  TicketHolder,
  TicketRecord,
  TicketStartFacts,
} from '../../work.interface';

// Why a resolver's change of a ticket matched nothing, read once the write refused it. The first row
// that does not hold is the refusal; a ticket that passes them all is another resolver's.
// A ticket cancelled from the Builder is no session's to change or to hold.
const NOT_CANCELLED: Rule<TicketHoldingFacts, DomainError> = {
  holds: ({ ticket }) => ticket?.status !== 'cancelled',
  refusal: ({ key }) => new TicketCancelled(key),
};

const OWNERSHIP_RULES: readonly Rule<TicketHoldingFacts, DomainError>[] = [
  { holds: ({ ticket }) => ticket !== null, refusal: ({ key }) => new TicketNotTracked(key) },
  NOT_CANCELLED,
];

// Why a claim that took no ticket must not pass as held: a cancelled ticket stays cancelled, even on
// the slot that held it.
const CLAIM_RULES: readonly Rule<TicketHoldingFacts, DomainError>[] = [NOT_CANCELLED];

// What a start from the Builder must respect (D61, D68): a ticket another member holds open is
// theirs — their resolver works it, and a cancel of the Builder ticket would leave it as it is. A
// closed one is taken again by whoever claims it.
const START_RULES: readonly Rule<TicketStartFacts, DomainError>[] = [
  {
    holds: ({ ticket, starter }) =>
      ticket === null ||
      ticket.owner.memberId === starter.memberId ||
      CLOSED_TICKET_STATUSES.includes(ticket.status),
    refusal: ({ key }) => new TicketHeldByAnother(key, "another member's resolver"),
  },
];

// Who holds a ticket, as who asked reads it: the first relation that applies, else the
// member's resolver of another slot.
const HOLDER_RELATIONS: readonly HolderRelation[] = [
  {
    applies: (ticket, { owner }) => ticket.owner.memberId !== owner.memberId,
    sentence: (slot) => `another member's resolver ${slot}`,
  },
  {
    applies: (ticket, { projectId }) => ticket.projectId !== projectId,
    sentence: (slot) => `resolver ${slot}, on another repository`,
  },
];

// Who holds a ticket: whether it is the claimer's (the member's resolver of that slot, on that
// project), what a claim answers and refuses, why a resolver's change of it matched nothing, whether
// a member may start its key from the Builder (D61, D68), and whether a planned one may be given to a
// resolver.
@Injectable()
export class TicketOwnershipUtils {
  // Whether the ticket is the claimer's: the member's own resolver of that slot, on that project.
  // Another member's resolver of the same number holds it for them (D61), and so does the member's
  // resolver on another of their projects of the same tracker.
  isHeldBy(ticket: TicketRecord, { owner, projectId, slot }: TicketHolder): boolean {
    return (
      ticket.owner.memberId === owner.memberId &&
      ticket.projectId === projectId &&
      ticket.slot === slot
    );
  }

  // What a claim answers, once the ticket of its key is read: the claimer's, or who holds it.
  claimResultOf(held: TicketRecord | null, holder: TicketHolder): ClaimResult {
    return held && this.isHeldBy(held, holder)
      ? { claimed: true, ticket: held }
      : { claimed: false, heldBy: held ? this.holderOf(held, holder) : undefined };
  }

  startRefusalOf(facts: TicketStartFacts): DomainError | null {
    return START_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // A planned ticket a resolver holds open is given to none, its own member's included (D58): the
  // session would go to the least busy resolver, and its claim be refused. A closed one is taken again.
  implementationRefusalOf({ key, ticket, asker }: ImplementationStartFacts): DomainError | null {
    return ticket === null || CLOSED_TICKET_STATUSES.includes(ticket.status)
      ? null
      : new TicketHeldByAnother(key, this.holderOf(ticket, asker));
  }

  claimRefusalOf(facts: TicketHoldingFacts): DomainError | null {
    return CLAIM_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  refusalOf(facts: TicketHoldingFacts): DomainError {
    return (
      OWNERSHIP_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ??
      new TicketHeldByAnother(facts.key, this.holderOf(facts.ticket, facts.holder))
    );
  }

  private holderOf(ticket: TicketRecord | null, asker: TicketAsker): string {
    return ticket
      ? (HOLDER_RELATIONS.find((relation) => relation.applies(ticket, asker))?.sentence(
          ticket.slot,
        ) ?? `resolver ${ticket.slot}`)
      : 'no resolver';
  }
}
