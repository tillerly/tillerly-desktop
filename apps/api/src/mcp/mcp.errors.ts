import { NotFoundError, RejectedError } from '../common/domain-error';

export class RunHasNoProject extends RejectedError {
  readonly code = 'RUN_HAS_NO_PROJECT';

  constructor() {
    super('The run has no project');
  }
}

export class RunHasNoPlan extends RejectedError {
  readonly code = 'RUN_HAS_NO_PLAN';

  constructor() {
    super('The run has no plan');
  }
}

export class ProjectOfRunGone extends NotFoundError {
  readonly code = 'PROJECT_OF_RUN_GONE';

  constructor() {
    super('The project of this run no longer exists');
  }
}

export class NoCodeHostRemote extends RejectedError {
  readonly code = 'NO_CODE_HOST_REMOTE';

  constructor(name: string) {
    super(`${name} has no remote on the code host`);
  }
}

export class NotARepositoryOfPlan extends RejectedError {
  readonly code = 'NOT_A_REPOSITORY_OF_PLAN';

  constructor(repository: string, names: string[]) {
    super(`${repository} is not a repository of this plan: ${names.join(', ')}`);
  }
}
