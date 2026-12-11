import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound } from '../common/assert';
import { MemberMapper } from './member.mapper';
import { LastOrganizationAdmin, MemberNotFound, NotSignedIn } from './members.errors';
import type {
  MemberUser,
  CurrentMember,
  Invitee,
  MemberAccess,
  MemberAccount,
  MemberInput,
  MembershipInput,
  OrganizationRoleCount,
} from './members.interface';
import type {
  MemberRecord,
  MemberRoleBody,
  MeView,
  MemberTeamView,
  MemberView,
} from './members.types';
import type { OwnerRef, SignedInUser, TenantRef } from '../tenancy/tenancy.interface';
import type { Named, Reassignable, OwnerView } from '../tenancy/tenancy.types';
import { MemberRepository } from './member.repository';
import { TeamMemberships } from './team-memberships.port';
import { MemberRolesUtils } from './utils/member-roles.utils';

// The members' use cases: which member a user signed in is, who they are for the dashboard, the
// organization's members and their roles, every member as an owner, whether a person an invitation
// names is a member already, and the member an accepted invitation makes. A member's teams are
// Teams' own: asked of TeamMemberships, and put with the member here.
@Injectable()
export class MembersService {
  constructor(
    private readonly members: MemberRepository,
    private readonly memberships: TeamMemberships,
    private readonly mapper: MemberMapper,
    private readonly roles: MemberRolesUtils,
  ) {}

  // The member a user is, with their teams; null for a person of no organization yet. One statement:
  // the member guard asks it on every request (D122).
  async currentOfUser(userId: string): Promise<CurrentMember | null> {
    return (await this.members.findCurrentOfUser(userId))?.member ?? null;
  }

  // The member a request acts as: of the tenant its URL names, else of the person's
  // organization, as the routes of before, with their user's entitlements (D185); null when they are
  // none there.
  async accessOf(userId: string, tenantId: string | undefined): Promise<MemberAccess | null> {
    return tenantId === undefined
      ? this.members.findCurrentOfUser(userId)
      : this.members.findInTenant(userId, { tenantId });
  }

  // Who is asking, in one statement (D122); a user no longer there is nobody signed in.
  async me({ userId }: SignedInUser): Promise<MeView> {
    return assertFound(await this.members.meOf(userId), () => new NotSignedIn());
  }

  // The organization's members, for one of its members or for the platform's registry (D114).
  // Every member of the tenant by name, its owner alone in a person's own (Outcomes).
  namesIn(tenant: TenantRef): Promise<OwnerView[]> {
    return this.members.namesIn(tenant);
  }

  async list(tenant: TenantRef): Promise<MemberView[]> {
    const members = await this.members.list(tenant);
    const teams = await this.memberships.ofMembers(
      tenant,
      members.map((member) => member.id),
    );
    return members.map((member) => this.mapper.toView(member, teams.get(member.id) ?? []));
  }

  // An organization admin sets a member's role (D36, D50); PostgreSQL keeps the last admin (D38).
  async setRole(admin: CurrentMember, memberId: string, body: MemberRoleBody): Promise<MemberView> {
    const written = assertFound(
      await this.members.setRole(admin, memberId, body.role),
      () => new LastOrganizationAdmin(),
    );
    assertAffected(written, () => new MemberNotFound(memberId));
    const member = assertFound(
      await this.members.findRecord(admin, memberId),
      () => new MemberNotFound(memberId),
    );
    return this.mapper.toView(member, await this.teamsOf(admin, memberId));
  }

  // A member of the organization, deactivated or not; null for another organization's.
  async recordOf(tenant: TenantRef, memberId: string): Promise<MemberRecord | null> {
    return this.members.findRecord(tenant, memberId);
  }

  // A member of the organization and their user, deactivated or not; null for another
  // organization's: whom an admin's password link is for.
  async accountOf(tenant: TenantRef, memberId: string): Promise<MemberAccount | null> {
    return this.members.findAccount(tenant, memberId);
  }

  // Deactivates the member at this instant (D74): the count written (0: none, or one deactivated
  // already), or null when they are the organization's last admin, which PostgreSQL refuses. In the
  // transaction open in the call.
  async deactivate(tenant: TenantRef, memberId: string, at: Date): Promise<number | null> {
    return this.members.deactivate(tenant, memberId, at);
  }

  // A list of the work, each item with its owner named: one read of the names for the list.
  // An owner always is: a member is deactivated, never deleted, and keeps their name (D74).
  async named<T extends { ownerId: string }>(
    tenant: TenantRef,
    items: readonly T[],
  ): Promise<Named<T>[]> {
    const owners = await this.members.ownersOf(
      tenant,
      items.map((item) => item.ownerId),
    );
    return items.map(({ ownerId, ...item }) => ({
      ...item,
      owner: owners.get(ownerId) ?? { id: ownerId, name: '' },
    }));
  }

  // A list of the work, named, each item with whether the viewer may reassign it: one read of
  // its owners' teams for the list.
  async reassignableFor<T extends { owner: OwnerView }>(
    viewer: CurrentMember,
    items: readonly T[],
  ): Promise<Reassignable<T>[]> {
    const teams = await this.memberships.ofMembers(viewer, [
      ...new Set(items.map((item) => item.owner.id)),
    ]);
    return items.map((item) => ({
      ...item,
      reassignable: this.roles.mayReassign({
        viewer,
        ownerId: item.owner.id,
        ownerTeamIds: (teams.get(item.owner.id) ?? []).map((team) => team.id),
      }),
    }));
  }

  async isOfOrganization(tenant: TenantRef, memberId: string): Promise<boolean> {
    return this.members.isOfOrganization(tenant, memberId);
  }

  async isInATeam(owner: OwnerRef): Promise<boolean> {
    return this.memberships.isInATeam(owner);
  }

  async owners(): Promise<OwnerRef[]> {
    return this.members.owners();
  }

  async userIdOf(owner: OwnerRef): Promise<string | null> {
    return this.members.userIdOf(owner);
  }

  async userIdsOf(tenant: TenantRef, memberIds: readonly string[]): Promise<MemberUser[]> {
    return this.members.userIdsOf(tenant, memberIds);
  }

  async ownersOfUser(userId: string): Promise<OwnerRef[]> {
    return this.members.ownersOfUser(userId);
  }

  async countByOrganizationAndRole(): Promise<OrganizationRoleCount[]> {
    return this.members.countByOrganizationAndRole();
  }

  async inviteeOf(tenant: TenantRef, email: string): Promise<Invitee | null> {
    const invitee = await this.members.inviteeOf(tenant, email);
    return invitee && this.mapper.toInvitee(invitee, await this.teamsOf(tenant, invitee.memberId));
  }

  async ensure(member: MemberInput): Promise<boolean> {
    return this.members.ensure(member);
  }

  async admitPersonal(tenant: TenantRef, userId: string): Promise<string> {
    return this.members.admitPersonal(tenant, userId);
  }

  async personalTenantOf(userId: string): Promise<TenantRef | null> {
    return this.members.findPersonalTenant(userId);
  }

  async admit(membership: MembershipInput): Promise<string> {
    return this.members.admit(membership);
  }

  private async teamsOf(tenant: TenantRef, memberId: string): Promise<MemberTeamView[]> {
    return (await this.memberships.ofMembers(tenant, [memberId])).get(memberId) ?? [];
  }
}
