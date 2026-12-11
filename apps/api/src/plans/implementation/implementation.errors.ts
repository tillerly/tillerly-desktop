import { NotFoundError, RejectedError } from '../../common/domain-error';

export class PlanNotPublished extends RejectedError {
  readonly code = 'PLAN_NOT_PUBLISHED';

  constructor() {
    super('Publish the plan before implementing it');
  }
}

export class PlanTicketNotFound extends NotFoundError {
  readonly code = 'PLAN_TICKET_NOT_FOUND';

  constructor(id: string) {
    super(`Ticket ${id} not found in this plan`);
  }
}

export class TicketNotPublished extends RejectedError {
  readonly code = 'TICKET_NOT_PUBLISHED';

  constructor() {
    super('Publish the ticket before implementing it');
  }
}

export class ProjectOfTicketDisabled extends RejectedError {
  readonly code = 'PROJECT_OF_TICKET_DISABLED';

  constructor(name: string) {
    super(`Enable ${name} on the Projects page first`);
  }
}
