import { RejectedError } from '../common/domain-error';

export class ReposRootNotSet extends RejectedError {
  readonly code = 'REPOS_ROOT_NOT_SET';

  constructor() {
    super('Set the folder of your repositories first');
  }
}

export class ReposRootNotAFolder extends RejectedError {
  readonly code = 'REPOS_ROOT_NOT_A_FOLDER';

  constructor(root: string) {
    super(`${root} is not a folder`);
  }
}

// A folder of more repositories than a listing holds: the member's Runner says so rather
// than send what the API would refuse.
export class TooManyRepositories extends RejectedError {
  readonly code = 'TOO_MANY_REPOSITORIES';

  constructor(root: string, max: number) {
    super(`${root} holds more than ${max} repositories: choose a folder with fewer`);
  }
}

// The Runner could not make its own clone of a project of the code host (D83): git's first line
// says why — a key the code host refuses, a host it cannot reach.
export class ProjectNotCloned extends RejectedError {
  readonly code = 'PROJECT_NOT_CLONED';

  constructor(name: string, reason: string) {
    super(`${name} could not be cloned: ${reason}`);
  }
}

// The Runner could not make a ticket's repository beside its clone (D86): git's first line says why.
export class TicketRepositoryNotMade extends RejectedError {
  readonly code = 'TICKET_REPOSITORY_NOT_MADE';

  constructor(reason: string) {
    super(`The ticket's repository could not be made: ${reason}`);
  }
}

// The Runner cannot find the repository of a run in its member's repositories folder.
export class ProjectNotCheckedOut extends RejectedError {
  readonly code = 'PROJECT_NOT_CHECKED_OUT';

  constructor(name: string) {
    super(`${name} cannot be checked out on this machine: it is not in the repositories folder`);
  }
}

// The folder the Runner was listing when it was revoked: the listing is not sent.
export class ScanForgotten extends RejectedError {
  readonly code = 'SCAN_FORGOTTEN';

  constructor() {
    super('Stopped: the machine was revoked');
  }
}
