import { ConflictError, NotFoundError, ForbiddenError } from '../common/domain-error';

export class TeamNotFound extends NotFoundError {
  readonly code = 'TEAM_NOT_FOUND';

  constructor(id: string) {
    super(`No team ${id} in this organization.`);
  }
}

export class TeamNameTaken extends ConflictError {
  readonly code = 'TEAM_NAME_TAKEN';

  constructor(name: string) {
    super(`The organization already has a team named ${name}.`);
  }
}

// A team's members are managed by an organization admin or an admin of that team (D50).
export class NotATeamAdmin extends ForbiddenError {
  readonly code = 'NOT_A_TEAM_ADMIN';

  constructor() {
    super('Only an admin of this team, or of the organization, changes its members.');
  }
}

export class NotInTheTeam extends NotFoundError {
  readonly code = 'TEAM_MEMBER_NOT_FOUND';

  constructor(memberId: string) {
    super(`Member ${memberId} is not in this team.`);
  }
}
