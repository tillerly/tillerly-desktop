import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type {
  CurrentMemberRow,
  InviteeRow,
  MeRow,
  MemberAccountRow,
  MemberUserRow,
  MemberViewRow,
  OwnerRow,
  OwnerViewRow,
  RoleCountRow,
} from './prisma/prisma-member.types';
import type {
  CurrentMember,
  Invitee,
  MemberAccess,
  MemberAccount,
  MemberUser,
  MemberInput,
  MembershipInput,
  OrganizationRoleCount,
} from './members.interface';
import type {
  InviteeRecord,
  MemberRecord,
  MeMemberView,
  MeView,
  MemberTeamView,
  MemberView,
  MeTenantView,
  OrganizationRole,
} from './members.types';
import { PRESENT, TENANTS_ORDER } from './prisma/prisma-member.queries';
import { raise } from '../common/assert';
import { MEMBER_WITHOUT_ROLE } from './members.constants';
import { TENANT_KIND } from '../tenants/tenants.constants';
import { ENTITLEMENT } from '../entitlements/entitlements.constants';
import { USER_KIND_ROLE } from '../users/users.constants';
import { IN_THE_TEAM } from '../teams/prisma/prisma-team.queries';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { OwnerView } from '../tenancy/tenancy.types';

// The member a request is signed in as, with their teams of today in the same statement (D122):
// team_members read here, not asked of TeamMemberships, since every request of the dashboard reads it;
// a membership closed is history (IN_THE_TEAM, Teams' own fragment, D151).
export const currentMemberSelect = {
  id: true,
  userId: true,
  tenantId: true,
  tenantKind: true,
  role: true,
  teams: { where: IN_THE_TEAM, select: { teamId: true, role: true } },
  // The user's entitlements (D185), in the same statement: a request in an organization needs `online`.
  user: {
    select: { entitlements: { select: { entitlement: true }, orderBy: { entitlement: 'asc' } } },
  },
} satisfies Prisma.MemberSelect;

export const inviteeSelect = {
  id: true,
  role: true,
} satisfies Prisma.MemberSelect;

// A member and the person they are (D175): whose Runner runs their work.
export const memberUserSelect = { id: true, userId: true } satisfies Prisma.MemberSelect;

export const ownerSelect = {
  id: true,
  tenantId: true,
} satisfies Prisma.MemberSelect;

export const memberViewSelect = {
  id: true,
  role: true,
  removedAt: true,
  user: { select: { name: true, email: true } },
} satisfies Prisma.MemberSelect;

export const memberAccountSelect = {
  id: true,
  userId: true,
  role: true,
  removedAt: true,
  user: { select: { name: true } },
} satisfies Prisma.MemberSelect;

// A member as the owner of a piece of work: their id and their user's name.
export const ownerViewSelect = {
  id: true,
  user: { select: { name: true } },
} satisfies Prisma.MemberSelect;

// Who is asking, for the dashboard, in one statement (D122): the user, their platform role, and their
// members still there — their own tenant's and their organization's, with its name and their teams by
// name.
export const meSelect = {
  id: true,
  name: true,
  email: true,
  platformRole: true,
  memberships: {
    where: PRESENT,
    orderBy: TENANTS_ORDER,
    select: {
      id: true,
      tenantId: true,
      tenantKind: true,
      role: true,
      tenant: { select: { organization: { select: { id: true, name: true } } } },
      teams: {
        where: IN_THE_TEAM,
        select: { role: true, team: { select: { id: true, name: true } } },
        orderBy: { team: { name: 'asc' } },
      },
    },
  },
  // In the same statement (D122): the entitlements, in their enum's order (D185).
  entitlements: { select: { entitlement: true }, orderBy: { entitlement: 'asc' } },
} satisfies Prisma.UserSelect;

// The members' rows, and the views their teams complete: the teams are asked of TeamMemberships, but
// by the two reads of every request (currentMemberSelect, meSelect), which read them in their one
// statement (D122).
@Injectable()
export class MemberMapper {
  toAccess(row: CurrentMemberRow): MemberAccess {
    return {
      member: this.toCurrent(row),
      entitlements: row.user.entitlements.map(({ entitlement }) => ENTITLEMENT[entitlement]),
    };
  }

  toCurrent(row: CurrentMemberRow): CurrentMember {
    return {
      userId: row.userId,
      memberId: row.id,
      tenantId: row.tenantId,
      tenantKind: row.tenantKind,
      organizationRole: row.role,
      teams: row.teams.map((team) => ({ teamId: team.teamId, role: team.role })),
    };
  }

  toInviteeRecord(row: InviteeRow): InviteeRecord {
    return { memberId: row.id, role: this.roleOf(row.role) };
  }

  toRoleCount({ tenantId, role, _count }: RoleCountRow): OrganizationRoleCount {
    return { organizationId: tenantId, role: this.roleOf(role), count: _count._all };
  }

  toInvitee(invitee: InviteeRecord, teams: readonly MemberTeamView[]): Invitee {
    return {
      memberId: invitee.memberId,
      role: invitee.role,
      teamIds: teams.map((team) => team.id),
    };
  }

  toMemberUser(row: MemberUserRow): MemberUser {
    return { memberId: row.id, userId: row.userId };
  }

  toOwnerView(row: OwnerViewRow): OwnerView {
    return { id: row.id, name: row.user.name };
  }

  toOwnerViews(rows: OwnerViewRow[]): ReadonlyMap<string, OwnerView> {
    return new Map(rows.map((row) => [row.id, this.toOwnerView(row)]));
  }

  // The owner of each id, in the order of the ids: one the read did not find is its id with no name.
  toOwnersOf(ownerIds: readonly string[], owners: ReadonlyMap<string, OwnerView>): OwnerView[] {
    return ownerIds.map((id) => owners.get(id) ?? { id, name: '' });
  }

  toTenant(row: OwnerRow): TenantRef {
    return { tenantId: row.tenantId };
  }

  toOwner(row: OwnerRow): OwnerRef {
    return { tenantId: row.tenantId, memberId: row.id };
  }

  toRecord(row: MemberViewRow): MemberRecord {
    return {
      id: row.id,
      name: row.user.name,
      email: row.user.email,
      role: this.roleOf(row.role),
      deactivated: row.removedAt !== null,
    };
  }

  toAccount(row: MemberAccountRow): MemberAccount {
    return {
      id: row.id,
      userId: row.userId,
      name: row.user.name,
      role: this.roleOf(row.role),
      deactivated: row.removedAt !== null,
    };
  }

  toView(member: MemberRecord, teams: readonly MemberTeamView[]): MemberView {
    return {
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      deactivated: member.deactivated,
      teams: Array.from(teams),
    };
  }

  // A user with no member yet answers member: null; a super admin is the platform role (D116).
  toMe(row: MeRow): MeView {
    return {
      user: { id: row.id, name: row.name, email: row.email },
      superAdmin: row.platformRole === USER_KIND_ROLE.super_admin,
      member: this.toMeMember(
        row.memberships.find(({ tenantKind }) => tenantKind === TENANT_KIND.organization) ?? null,
      ),
      tenants: row.memberships.map((membership) => this.toMeTenant(membership)),
      entitlements: row.entitlements.map(({ entitlement }) => ENTITLEMENT[entitlement]),
    };
  }

  private toMeTenant(row: MeRow['memberships'][number]): MeTenantView {
    return {
      id: row.tenantId,
      memberId: row.id,
      kind: row.tenantKind,
      name: row.tenant.organization?.name ?? null,
      role: row.role,
    };
  }

  private toMeMember(row: MeRow['memberships'][number] | null): MeMemberView | null {
    return (
      row && {
        id: row.id,
        organization: this.toMeOrganization(row),
        teams: row.teams.map(({ role, team }) => ({ id: team.id, name: team.name, role })),
      }
    );
  }

  toCreateData({ id, tenantId, userId, role }: MemberInput): Prisma.MemberUncheckedCreateInput {
    return { id, tenantId, tenantKind: TENANT_KIND.organization, userId, role };
  }

  toAdmissionData({ tenantId, userId, role }: MembershipInput): Prisma.MemberUncheckedCreateInput {
    return { tenantId, tenantKind: TENANT_KIND.organization, userId, role };
  }

  // A person's member in their own tenant: no role (members_role_in_an_organization).
  toPersonalData({ tenantId }: TenantRef, userId: string): Prisma.MemberUncheckedCreateInput {
    return { tenantId, tenantKind: TENANT_KIND.personal, userId, role: null };
  }

  private toMeOrganization(row: MeRow['memberships'][number]): MeMemberView['organization'] {
    const organization = row.tenant.organization ?? raise(new Error(MEMBER_WITHOUT_ROLE));
    return { id: organization.id, name: organization.name, role: this.roleOf(row.role) };
  }

  // An organization's member's role: never null there (members_role_in_an_organization).
  private roleOf(role: OrganizationRole | null): OrganizationRole {
    return role ?? raise(new Error(MEMBER_WITHOUT_ROLE));
  }
}
