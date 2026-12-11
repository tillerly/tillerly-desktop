import { ConflictError, NotFoundError, RejectedError } from '../../common/domain-error';

export class RepositoryNotInPlan extends RejectedError {
  readonly code = 'REPOSITORY_NOT_IN_PLAN';

  constructor() {
    super('The repository of a ticket must be one of the plan');
  }
}

export class TicketDraftNotFound extends NotFoundError {
  readonly code = 'TICKET_DRAFT_NOT_FOUND';

  constructor(id: string) {
    super(`Ticket draft ${id} not found in this plan`);
  }
}

export class PublishedTicketKeepsRepository extends RejectedError {
  readonly code = 'PUBLISHED_TICKET_KEEPS_REPOSITORY';

  constructor(ticketKey: string, projectName: string) {
    super(`${ticketKey} is published in ${projectName}: it stays in that repository`);
  }
}

export class PublishedTicketKeepsType extends RejectedError {
  readonly code = 'PUBLISHED_TICKET_KEEPS_TYPE';

  constructor(ticketKey: string, type: string) {
    super(`${ticketKey} is published as a ${type}: change its type on its tracker`);
  }
}

export class UnknownBlockingTickets extends RejectedError {
  readonly code = 'UNKNOWN_BLOCKING_TICKETS';

  constructor(ids: string[]) {
    super(`Unknown blocking tickets: ${ids.join(', ')}`);
  }
}

// A ticket can only wait for tickets worked before it: the message says which rule it broke.
export class BlockingOrderBroken extends RejectedError {
  readonly code = 'BLOCKING_ORDER_BROKEN';
}

export class DependentsMustFollow extends RejectedError {
  readonly code = 'DEPENDENTS_MUST_FOLLOW';

  constructor(positions: number[]) {
    super(`T${positions.join(', T')} wait for this ticket: it must stay before them`);
  }
}

export class TicketSaveFailed extends ConflictError {
  readonly code = 'TICKET_SAVE_FAILED';

  constructor() {
    super('The ticket was not saved');
  }
}

export class TicketAlreadyPublished extends RejectedError {
  readonly code = 'TICKET_ALREADY_PUBLISHED';

  constructor(ticketKey: string) {
    super(`This ticket is already published as ${ticketKey}`);
  }
}

export class AdrDraftNotFound extends NotFoundError {
  readonly code = 'ADR_DRAFT_NOT_FOUND';

  constructor(id: string) {
    super(`ADR draft ${id} not found in this plan`);
  }
}

// An ADR already published on its documentation's site is changed there.
export class AdrPublishedAt extends RejectedError {
  readonly code = 'ADR_PUBLISHED_AT';

  constructor(pageUrl: string) {
    super(`This ADR is already published at ${pageUrl}: change it there`);
  }
}

export class AdrAlreadyPublished extends RejectedError {
  readonly code = 'ADR_ALREADY_PUBLISHED';

  constructor() {
    super('This ADR is already published');
  }
}

export class DomainTermNotFound extends NotFoundError {
  readonly code = 'DOMAIN_TERM_NOT_FOUND';

  constructor(id: string) {
    super(`Domain term ${id} not found in this plan`);
  }
}

export class DomainTermPublished extends RejectedError {
  readonly code = 'DOMAIN_TERM_PUBLISHED';

  constructor() {
    super('This term is already on the domain page');
  }
}

// The plan of an imported ticket revises that ticket only.
export class ImportedPlanHoldsOneTicket extends RejectedError {
  readonly code = 'IMPORTED_PLAN_HOLDS_ONE_TICKET';

  constructor() {
    super('This plan revises one imported ticket: it holds no other ticket');
  }
}
