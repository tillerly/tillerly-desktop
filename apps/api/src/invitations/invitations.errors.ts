import {
  ConflictError,
  NotFoundError,
  RejectedError,
  ForbiddenError,
} from '../common/domain-error';
import type { OrganizationRole } from '../members/members.types';

export class InvitationNotFound extends NotFoundError {
  readonly code = 'INVITATION_NOT_FOUND';

  constructor() {
    super('No such invitation: it may have been accepted, revoked or never made.');
  }
}

export class NotAllowedToInvite extends ForbiddenError {
  readonly code = 'NOT_ALLOWED_TO_INVITE';

  constructor() {
    super(
      'Only an admin of the organization invites into it; a team admin invites into their own team, as a member of the organization, or as an admin a person who is one already.',
    );
  }
}

export class InviteeAlreadyMember extends ConflictError {
  readonly code = 'ALREADY_A_MEMBER';

  constructor(email: string) {
    super(`${email} is a member already: invite them into a team they are not in.`);
  }
}

export class InviteeRoleKept extends ConflictError {
  readonly code = 'INVITEE_ROLE_KEPT';

  constructor(email: string, role: OrganizationRole) {
    super(
      `${email} is a member already, with the role ${role}: an invitation into a team keeps it, so invite them as ${role}.`,
    );
  }
}

export class AlreadyInvited extends ConflictError {
  readonly code = 'ALREADY_INVITED';

  constructor(email: string) {
    super(`${email} has an open invitation already: copy its link, or revoke it first.`);
  }
}

// The same refusal, to an inviter who may not see the open invitation (a team admin, of another
// team's or of the organization's): they can neither copy it nor revoke it, so it says who can.
export class AlreadyInvitedUnseen extends ConflictError {
  readonly code = 'ALREADY_INVITED';

  constructor(email: string) {
    super(
      `${email} has an open invitation already, sent by someone else: an admin of the organization can revoke it, then invite again.`,
    );
  }
}

export class InvitationNotYours extends ForbiddenError {
  readonly code = 'INVITATION_NOT_YOURS';

  constructor() {
    super('This invitation is for another email: sign in with the one it was sent to.');
  }
}

export class InvitationNotOpen extends RejectedError {
  readonly code = 'INVITATION_NOT_OPEN';

  constructor() {
    super('This invitation was accepted, revoked or has expired: ask for a new one.');
  }
}

export class InvitationLinkUnreadable extends RejectedError {
  readonly code = 'INVITATION_LINK_UNREADABLE';

  constructor() {
    super(
      "This invitation's link cannot be read with the service's key: revoke it and invite again.",
    );
  }
}
