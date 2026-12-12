import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { AlreadyInAnOrganization } from '../../members/members.errors';
import type { CurrentMember } from '../../members/members.interface';
import { MemberRolesUtils } from '../../members/utils/member-roles.utils';
import { TeamNotFound } from '../../teams/teams.errors';
import {
  AlreadyInvited,
  AlreadyInvitedUnseen,
  InvitationNotOpen,
  InvitationNotYours,
  InviteeAlreadyMember,
  InviteeRoleKept,
  NotAllowedToInvite,
} from '../invitations.errors';
import type {
  AcceptFacts,
  OpenFacts,
  InviteFacts,
  PlatformInviteFacts,
} from '../invitations.interface';
import type { InvitationView } from '../invitations.types';

// The invitations' rules, as tables (D37, D42, D43, D114): who invites whom, whom the platform
// invites, who accepts one and while it is open, who sees an invitation, copies its link and revokes
// it, and what a refusal says of the open invitation of an email.
@Injectable()
export class InvitationRulesUtils {
  // Who invites whom (D37, D42): an organization admin into the organization and any of its teams; a
  // team admin into their own team, as a member of the organization, or an admin of it who is one
  // already; a member nobody. A member of the organization is invited into a team only, with the role
  // they have. The first row that does not hold is the refusal.
  private readonly inviteRules: readonly Rule<InviteFacts, DomainError>[] = [
    {
      holds: ({ body, teamOfOrganization }) => body.teamId === undefined || teamOfOrganization,
      refusal: ({ body }) => new TeamNotFound(body.teamId ?? ''),
    },
    {
      // A team admin names the admin role only for a person who is one already: their invitation adds
      // them to the team, and makes nobody an admin.
      holds: ({ inviter, body, invitee }) =>
        this.roles.isOrganizationAdmin(inviter) ||
        (this.roles.isTeamAdmin(inviter, body.teamId) &&
          (body.organizationRole === 'member' || invitee?.role === 'admin')),
      refusal: () => new NotAllowedToInvite(),
    },
    {
      holds: ({ invitee, body }) =>
        invitee === null || (body.teamId !== undefined && !invitee.teamIds.includes(body.teamId)),
      refusal: ({ body }) => new InviteeAlreadyMember(body.email),
    },
    {
      // Acceptance keeps a member's role (MembersService.admit): an invitation that named another
      // would promise what it does not do.
      holds: ({ invitee, body }) => invitee === null || invitee.role === body.organizationRole,
      refusal: ({ body, invitee }) =>
        new InviteeRoleKept(body.email, invitee?.role ?? body.organizationRole),
    },
  ];

  // Whom the platform invites (D114): anyone who is not a member of the organization yet. A
  // super admin invites with no team, so a member is never invited again.
  private readonly platformInviteRules: readonly Rule<PlatformInviteFacts, DomainError>[] = [
    {
      holds: ({ invitee }) => invitee === null,
      refusal: ({ body }) => new InviteeAlreadyMember(body.email),
    },
  ];

  // An invitation is accepted by the user it names, while it is open. Both emails are stored in lower
  // case (userEmailSchema, and PostgreSQL refuses any other).
  private readonly openRule: Rule<OpenFacts, DomainError> = {
    holds: ({ invitation, at }) =>
      invitation.acceptedAt === null &&
      invitation.revokedAt === null &&
      invitation.expiresAt.getTime() > at.getTime(),
    refusal: () => new InvitationNotOpen(),
  };

  private readonly acceptRules: readonly Rule<AcceptFacts, DomainError>[] = [
    {
      holds: ({ invitation, email }) => email === invitation.email,
      refusal: () => new InvitationNotYours(),
    },
    this.openRule,
    {
      // One organization per person until a person can belong to several: PostgreSQL holds it too, for an accept that races.
      holds: ({ invitation, organizationId }) =>
        organizationId === null || organizationId === invitation.organizationId,
      refusal: () => new AlreadyInAnOrganization(),
    },
  ];

  constructor(private readonly roles: MemberRolesUtils) {}

  inviteRefusal(facts: InviteFacts): DomainError | null {
    return this.inviteRules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  platformInviteRefusal(facts: PlatformInviteFacts): DomainError | null {
    return this.platformInviteRules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  acceptRefusal(facts: AcceptFacts): DomainError | null {
    return this.acceptRules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // An invitation read or joined by its link's token, before the person signs in (D115): open.
  openRefusal(facts: OpenFacts): DomainError | null {
    return this.openRule.holds(facts) ? null : this.openRule.refusal(facts);
  }

  // Why an invitation was not written although the rules passed: the open one of its email. An
  // inviter who may not see it is told who can revoke it, never shown it.
  alreadyInvitedOf(
    inviter: CurrentMember,
    email: string,
    open: InvitationView | null,
  ): DomainError {
    return this.alreadyInvited(email, open === null || this.canSee(inviter, open));
  }

  // The same, to a super admin (D114): an open invitation an admin of the organization made is theirs
  // to revoke.
  platformAlreadyInvitedOf(email: string, open: InvitationView | null): DomainError {
    return this.alreadyInvited(email, open === null || this.isPlatforms(open));
  }

  // Whether the platform made it (D114): the only invitations a super admin copies or revokes.
  isPlatforms(invitation: InvitationView): boolean {
    return invitation.invitedBy === null;
  }

  // Who sees an invitation, copies its link and revokes it (D43): whoever could have made it — an
  // admin of its organization, an admin of its team when it makes a member of the organization —
  // and its inviter. A team admin never handles a link that makes an admin of the organization. One
  // the platform made has no inviter: its organization's admins handle it (D114).
  canSee(viewer: CurrentMember, invitation: InvitationView): boolean {
    return (
      this.roles.isOrganizationAdmin(viewer) ||
      invitation.invitedBy?.id === viewer.userId ||
      (invitation.organizationRole === 'member' &&
        this.roles.isTeamAdmin(viewer, invitation.team?.id))
    );
  }

  // Refused with the open invitation of the email: its link and revocation to an inviter who sees
  // it, who can revoke it to one who does not.
  private alreadyInvited(email: string, seen: boolean): DomainError {
    return seen ? new AlreadyInvited(email) : new AlreadyInvitedUnseen(email);
  }
}
