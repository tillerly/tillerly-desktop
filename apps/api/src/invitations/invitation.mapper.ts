import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { TeamMembershipInput } from '../teams/teams.interface';
import type {
  InvitationOfferRecord,
  InvitationRecord,
  NewInvitation,
  SealedInvitation,
} from './invitations.interface';
import type {
  InvitationCountRow,
  InvitationOfferRow,
  InvitationRecordRow,
  InvitationSealedRow,
  InvitationViewRow,
} from './prisma/prisma-invitation.types';
import type { OrganizationCount } from '../organizations/organizations.interface';
import type { InvitationOfferView, InvitationView } from './invitations.types';

// The invitations (D41–D43, D114) between their rows and what the service answers: the selects of
// a view, of a sealed token, of a record and of a link's offer; the dashboard's views, the platform's
// counts by organization, the team an accepted invitation puts its member in, and when an invitation
// is open or expired.
export const invitationViewSelect = {
  id: true,
  email: true,
  organizationRole: true,
  teamRole: true,
  team: { select: { id: true, name: true } },
  invitedBy: { select: { id: true, name: true, email: true } },
  expiresAt: true,
  createdAt: true,
} satisfies Prisma.InvitationSelect;

export const invitationSealedSelect = {
  ...invitationViewSelect,
  tokenEncrypted: true,
} satisfies Prisma.InvitationSelect;

export const invitationRecordSelect = {
  id: true,
  organizationId: true,
  email: true,
  organizationRole: true,
  teamId: true,
  teamRole: true,
  expiresAt: true,
  acceptedAt: true,
  revokedAt: true,
} satisfies Prisma.InvitationSelect;

// An invitation read by its link's token, with the names of the organization and the team it offers.
export const invitationOfferSelect = {
  ...invitationRecordSelect,
  organization: { select: { name: true } },
  team: { select: { name: true } },
} satisfies Prisma.InvitationSelect;

@Injectable()
export class InvitationMapper {
  toView({
    team,
    teamRole,
    invitedBy,
    expiresAt,
    createdAt,
    ...row
  }: InvitationViewRow): InvitationView {
    return {
      ...row,
      team: team && teamRole ? { id: team.id, name: team.name, role: teamRole } : null,
      invitedBy,
      expiresAt: expiresAt.toISOString(),
      createdAt: createdAt.toISOString(),
    };
  }

  toSealed({ tokenEncrypted, ...row }: InvitationSealedRow): SealedInvitation {
    return { view: this.toView(row), tokenEncrypted };
  }

  toRecord(row: InvitationRecordRow): InvitationRecord {
    return row;
  }

  toOfferRecord({ organization, team, ...record }: InvitationOfferRow): InvitationOfferRecord {
    return { ...record, organizationName: organization.name, teamName: team?.name ?? null };
  }

  toOffer(record: InvitationOfferRecord, hasAccount: boolean): InvitationOfferView {
    return {
      organizationName: record.organizationName,
      organizationRole: record.organizationRole,
      teamName: record.teamName,
      teamRole: record.teamRole,
      email: record.email,
      hasAccount,
    };
  }

  toOrganizationCount({ organizationId, _count }: InvitationCountRow): OrganizationCount {
    return { organizationId, count: _count._all };
  }

  // The team an accepted invitation puts its member in, with its role: none for an invitation into
  // the organization only.
  toTeamMemberships(
    { teamId, teamRole }: InvitationRecord,
    memberId: string,
  ): TeamMembershipInput[] {
    return teamId && teamRole ? [{ teamId, memberId, role: teamRole }] : [];
  }

  toCreateData(invitation: NewInvitation): Prisma.InvitationUncheckedCreateInput {
    return invitation;
  }

  // Open at `at`: neither accepted nor revoked, and not expired.
  openAt(at: Date): Prisma.InvitationWhereInput {
    return { acceptedAt: null, revokedAt: null, expiresAt: { gt: at } };
  }

  // Expired at `at`: neither accepted nor revoked, past its expiry.
  expiredAt(at: Date): Prisma.InvitationWhereInput {
    return { acceptedAt: null, revokedAt: null, expiresAt: { lte: at } };
  }
}
