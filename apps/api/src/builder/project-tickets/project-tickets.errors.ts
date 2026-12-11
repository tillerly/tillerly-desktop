import { RejectedError } from '../../common/domain-error';

// A ticket of a plan is implemented from its plan.
export class TicketOfAPlan extends RejectedError {
  readonly code = 'TICKET_OF_A_PLAN';

  constructor(key: string, position: number, planTitle: string) {
    super(`${key} is T${position} of the plan "${planTitle}": implement it from the plan`);
  }
}

export class EpicNotStartable extends RejectedError {
  readonly code = 'EPIC_NOT_STARTABLE';

  constructor(key: string) {
    super(`${key} is an epic: start its tickets`);
  }
}

// A ticket starts in a project whose Tickets are on its tracker's project (D132).
export class TicketNotOfRepository extends RejectedError {
  readonly code = 'TICKET_NOT_OF_REPOSITORY';

  constructor(key: string, projectName: string, projectKey: string) {
    super(`${key} cannot start in ${projectName}: its Tickets are those of ${projectKey}`);
  }
}

// An existing branch chosen at Start is one of the repository's on the code host (D136).
export class BranchNotOnCodeHost extends RejectedError {
  readonly code = 'BRANCH_NOT_ON_CODE_HOST';

  constructor(branch: string, projectName: string) {
    super(
      `${branch} is not a branch of ${projectName} on its code host: choose one of its branches`,
    );
  }
}

// Nor while the repository's base branch is unknown (D136): no branch could be told apart from it.
export class BaseBranchUnknown extends RejectedError {
  readonly code = 'BASE_BRANCH_UNKNOWN';

  constructor(projectName: string) {
    super(
      `The base branch of ${projectName} is not known yet: choose it on Settings › Projects, then start the ticket on an existing branch`,
    );
  }
}

// A ticket never starts on its repository's base branch (D136): its resolver would push there.
export class BranchIsBase extends RejectedError {
  readonly code = 'BRANCH_IS_BASE';

  constructor(branch: string) {
    super(`${branch} is the base branch of the repository: start the ticket on another branch`);
  }
}

// Nor on a branch an open pull request goes to (D136): its resolver would push into another's work.
export class BranchIsDestination extends RejectedError {
  readonly code = 'BRANCH_IS_DESTINATION';

  constructor(branch: string, pullRequestId: number) {
    super(
      `${branch} is the destination of the open pull request #${pullRequestId}: start the ticket on another branch`,
    );
  }
}

// A ticket whose own open ticket is on another branch: its claim keeps that one (D136).
export class TicketOpenOnAnotherBranch extends RejectedError {
  readonly code = 'TICKET_OPEN_ON_ANOTHER_BRANCH';

  constructor(key: string, branch: string) {
    super(
      `${key} is open on ${branch}, which its resolver keeps: start it on that branch, or on a new one`,
    );
  }
}
