import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';

export class ReposRootNotSet extends RejectedError {
  readonly code = 'REPOS_ROOT_NOT_SET';

  constructor() {
    super('Set the folder of your repositories first');
  }
}

export class ProjectNotFound extends NotFoundError {
  readonly code = 'PROJECT_NOT_FOUND';

  constructor(id: string) {
    super(`Project ${id} not found`);
  }
}

// A listing of a folder the member no longer has: they set another while their Runner
// listed it, and the listing of the new one follows.
export class ScanOfAnotherFolder extends ConflictError {
  readonly code = 'SCAN_OF_ANOTHER_FOLDER';

  constructor(root: string) {
    super(`Your folder changed while your machine listed ${root}: list the new one`);
  }
}

// A member whose projects come from their code host imports them; the folder is not scanned.
export class ProjectsFromCodeHost extends RejectedError {
  readonly code = 'PROJECTS_FROM_CODE_HOST';

  constructor() {
    super('Your projects come from your code host: import them, or choose your folder');
  }
}

// A member whose projects come from their folder lists it; nothing is imported.
export class ProjectsFromFolder extends RejectedError {
  readonly code = 'PROJECTS_FROM_FOLDER';

  constructor() {
    super('Your projects come from your folder: choose your code host to import them');
  }
}

export class ProjectMissing extends RejectedError {
  readonly code = 'PROJECT_MISSING';

  constructor(name: string) {
    super(`${name} is no longer in the repositories folder`);
  }
}

// A project is given, in a role, a connector the code does not integrate for that role.
export class ConnectorDoesNotFillRole extends RejectedError {
  readonly code = 'CONNECTOR_DOES_NOT_FILL_ROLE';

  constructor(name: string, role: string) {
    super(`${name} cannot be the ${role} of a project: choose a connector integrated for ${role}`);
  }
}

// The triage reads the logs: a project without a Logs connector cannot have it on.
export class TriageNeedsLogs extends RejectedError {
  readonly code = 'TRIAGE_NEEDS_LOGS';

  constructor(name: string) {
    super(`${name} has no Logs connector: choose one before turning its triage on`);
  }
}

export class UnknownRepository extends RejectedError {
  readonly code = 'UNKNOWN_REPOSITORY';

  constructor() {
    super('Unknown repository');
  }
}

// The resolvers work only on enabled projects.
export class ResolversNeedEnabledProject extends RejectedError {
  readonly code = 'RESOLVERS_NEED_ENABLED_PROJECT';

  constructor(names: string) {
    super(
      `Enable ${names} on the Projects page first: the resolvers work only on enabled projects`,
    );
  }
}
