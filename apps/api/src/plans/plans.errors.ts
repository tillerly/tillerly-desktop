import {
  ConflictError,
  NotFoundError,
  RejectedError,
  ForbiddenError,
} from '../common/domain-error';

export class PlanNotFound extends NotFoundError {
  readonly code = 'PLAN_NOT_FOUND';

  constructor(id: string) {
    super(`Plan ${id} not found`);
  }
}

export class PlanBeingPublished extends RejectedError {
  readonly code = 'PLAN_BEING_PUBLISHED';

  constructor() {
    super('The plan is being published: wait for the publisher to finish');
  }
}

// A held write matched nothing, and the plan read after it would be written: what kept it out at
// that instant — a Reassign there and back, a publishing that ended meanwhile — is over.
export class PlanChangedMeanwhile extends ConflictError {
  readonly code = 'PLAN_CHANGED_MEANWHILE';

  constructor(title: string) {
    super(`"${title}" changed while you wrote: read it again`);
  }
}

export class TicketOfRemovedRepository extends RejectedError {
  readonly code = 'TICKET_OF_REMOVED_REPOSITORY';

  constructor(position: number, projectName: string) {
    super(
      `T${position} is a ticket of ${projectName}: move or delete it before removing the repository`,
    );
  }
}

// A ticket of a repository that is not enabled could not be implemented.
export class RepositoryNotEnabled extends RejectedError {
  readonly code = 'REPOSITORY_NOT_ENABLED';

  constructor(projectName: string) {
    super(
      `${projectName} is not enabled: enable it on Settings › Projects, then add it to the plan`,
    );
  }
}

// A change that would leave the plan with no repository.
export class PlanWithoutRepository extends RejectedError {
  readonly code = 'PLAN_WITHOUT_REPOSITORY';

  constructor() {
    super('A plan keeps at least one repository');
  }
}

// The planner names a repository by a name several of the member's projects have.
export class AmbiguousRepositoryName extends RejectedError {
  readonly code = 'AMBIGUOUS_REPOSITORY_NAME';

  constructor(name: string, slugs: readonly string[]) {
    super(
      `${name} names several repositories: name the one meant by its slug, ${slugs.join(', ')}`,
    );
  }
}

// The planner names a repository to add that is none of the member's projects.
export class UnknownRepositoryNames extends RejectedError {
  readonly code = 'UNKNOWN_REPOSITORY_NAMES';

  constructor(names: readonly string[], known: readonly string[]) {
    super(`No repository is named ${names.join(', ')}: the repositories are ${known.join(', ')}`);
  }
}

export class EpicFixedByPublishedTickets extends RejectedError {
  readonly code = 'EPIC_FIXED_BY_PUBLISHED_TICKETS';

  constructor() {
    super('The tickets are already published under the current epic');
  }
}

// The repository a plan publishes on is one of its repositories.
export class DocumentationProjectNotInPlan extends RejectedError {
  readonly code = 'DOCUMENTATION_PROJECT_NOT_IN_PLAN';

  constructor() {
    super('The repository the plan publishes its ADRs and terms on must be one of the plan');
  }
}

// An answer to a question the planner withdrew by asking again, answered meanwhile, or of another
// plan: nothing of the message is written. The dashboard shows this sentence as it is.
export class QuestionNotOpen extends ConflictError {
  readonly code = 'QUESTION_NOT_OPEN';

  constructor() {
    super('The planner has asked new questions since: answer those');
  }
}

// A plan is its owner's work (D50): only the member who created it deletes it.
export class PlanNotYours extends ForbiddenError {
  readonly code = 'PLAN_NOT_YOURS';

  constructor(title: string) {
    super(`"${title}" was created by another member: only they change it`);
  }
}

// A ticket of the plan is in the Builder (D80): deleting the plan would leave its sessions behind.
export class PlanTicketInBuilder extends RejectedError {
  readonly code = 'PLAN_TICKET_IN_BUILDER';

  constructor(position: number, key: string) {
    super(`T${position} (${key}) is in the Builder: cancel it there before deleting the plan`);
  }
}

// A message to the plan of a ticket started without a plan in the Builder: it only holds the ticket,
// and no planner turns there.
export class PlanWithoutPlanner extends RejectedError {
  readonly code = 'PLAN_WITHOUT_PLANNER';

  constructor(key: string) {
    super(`This plan only holds ${key}, started without a plan: there is no planner to write to`);
  }
}

// The plan of a Builder ticket goes only with it: deleting it alone would leave its Delivery ticket
// and its sessions behind.
export class PlanOfABuilderTicket extends RejectedError {
  readonly code = 'PLAN_OF_A_BUILDER_TICKET';

  constructor(key: string) {
    super(
      `This plan is the one of ${key} in the Builder: cancel ${key} there, and its plan goes with it`,
    );
  }
}
