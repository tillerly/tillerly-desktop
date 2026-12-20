import {
  ConflictError,
  NotFoundError,
  ForbiddenError,
  UnauthenticatedError,
} from '../common/domain-error';
import { NOT_AN_ORGANIZATION, NOT_SIGNED_IN } from './members.constants';

export class NotSignedIn extends UnauthenticatedError {
  readonly code = NOT_SIGNED_IN;

  constructor() {
    super('Sign in to use the service.');
  }
}

// A person signed in who is a member of no organization yet: an invitation's link makes them one.
export class NotAMember extends ForbiddenError {
  readonly code = 'NOT_A_MEMBER';

  constructor() {
    super('You are not a member of an organization yet: open the link of your invitation.');
  }
}

// A member of no team, on a route of the work (D51).
export class NotInATeam extends ForbiddenError {
  readonly code = 'NOT_IN_A_TEAM';

  constructor() {
    super('You are in no team yet: ask an admin of your organization to add you to one.');
  }
}

// A route only an organization admin calls (D41), called by a member who is not one.
export class NotAnOrganizationAdmin extends ForbiddenError {
  readonly code = 'NOT_AN_ORGANIZATION_ADMIN';

  constructor() {
    super('Only an admin of the organization changes this.');
  }
}

export class MemberNotFound extends NotFoundError {
  readonly code = 'MEMBER_NOT_FOUND';

  constructor(id: string) {
    super(`No member ${id} in this organization.`);
  }
}

// The write would leave the organization with no admin, which PostgreSQL refuses (D38).
export class LastOrganizationAdmin extends ConflictError {
  readonly code = 'LAST_ORGANIZATION_ADMIN';

  constructor() {
    super('An organization always has an admin: make another member admin first.');
  }
}

// A member of one organization accepting an invitation of another: one organization per person
// until a person can belong to several, which PostgreSQL holds.
export class AlreadyInAnOrganization extends ConflictError {
  readonly code = 'ALREADY_IN_AN_ORGANIZATION';

  constructor() {
    super('You are a member of another organization already: this invitation cannot be accepted.');
  }
}

// A super admin accepting an invitation (D116): a super admin is never a member, which
// PostgreSQL holds; who works in an organization has a second user, with another email.
export class SuperAdminNotAMember extends ConflictError {
  readonly code = 'SUPER_ADMIN_NOT_A_MEMBER';

  constructor() {
    super('A super admin is never a member of an organization: join it with another email.');
  }
}

// A route of an organization's people, in a person's own tenant: it has no team, no member
// but its owner, no invitation. Said in the glossary's words: the tenant is never on screen, the
// person reads their own as "Personal".
export class NotAnOrganization extends ForbiddenError {
  readonly code = NOT_AN_ORGANIZATION;

  constructor() {
    super('Only an organization has teams, members and invitations: there are none in Personal.');
  }
}
