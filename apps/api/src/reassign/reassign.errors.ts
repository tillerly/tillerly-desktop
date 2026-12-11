import { ConflictError, RejectedError, ForbiddenError } from '../common/domain-error';

export class ReassignNotAllowed extends ForbiddenError {
  readonly code = 'REASSIGN_NOT_ALLOWED';

  constructor(title: string) {
    super(
      `"${title}" is reassigned by its owner, an admin of a team they are in, or an organization admin`,
    );
  }
}

// A member who cannot take it: its owner already, or no team in common with its owner and
// whoever reassigns it.
export class AssigneeNotEligible extends RejectedError {
  readonly code = 'ASSIGNEE_NOT_ELIGIBLE';

  constructor(name: string, why: string) {
    super(`${name} cannot take it: ${why}`);
  }
}

export class ReassignWhileRunning extends ConflictError {
  readonly code = 'REASSIGN_WHILE_RUNNING';

  constructor(title: string) {
    super(`A session of "${title}" is running: wait for it to end, or stop it, then reassign it`);
  }
}

export class ReassignRepositoriesMissing extends ConflictError {
  readonly code = 'REASSIGN_REPOSITORIES_MISSING';

  constructor(name: string, repositories: readonly string[]) {
    super(
      `${name} has no project of ${repositories.join(', ')}: they add it on Settings › Projects, then it can be reassigned to them`,
    );
  }
}

// Another Reassign moved it first: what was read of it is stale.
export class PlanReassignedMeanwhile extends ConflictError {
  readonly code = 'PLAN_REASSIGNED_MEANWHILE';

  constructor(title: string) {
    super(`"${title}" was reassigned meanwhile: read it again`);
  }
}

// A plan whose ticket started on an existing branch is not reassigned (D136): the branch was chosen by
// its owner, and the new owner's Runner would push it with their own login. The new owner cancels it
// and starts it again, choosing a branch themselves.
export class ReassignOnChosenBranch extends ConflictError {
  readonly code = 'REASSIGN_ON_CHOSEN_BRANCH';

  constructor(title: string, branch: string) {
    super(
      `"${title}" works on ${branch}, a branch its owner chose at Start: it is not reassigned. The new owner cancels it and starts it again, choosing the branch themselves`,
    );
  }
}
