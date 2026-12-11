import { ForbiddenError } from '../common/domain-error';

// Whose Outcomes a member reads: their own; a team's and its members' on their days in it, as
// its admin; the organization's, every team's and every member's, as an admin of the organization.
export class OutcomesNotAllowed extends ForbiddenError {
  readonly code = 'OUTCOMES_NOT_ALLOWED';

  constructor() {
    super(
      "A member reads their own outcomes; a team's admin the team's and its members'; an admin of the organization everyone's.",
    );
  }
}
