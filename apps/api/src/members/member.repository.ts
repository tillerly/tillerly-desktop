import type {
  MemberUser,
  MemberAccess,
  MemberAccount,
  MemberInput,
  MembershipInput,
  OrganizationRoleCount,
} from './members.interface';
import type { InviteeRecord, MemberRecord, OrganizationRole, MeView } from './members.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { OwnerView } from '../tenancy/tenancy.types';

// The members (D27): a user in an organization, with their role; their teams are Teams' own, asked of
// TeamMemberships — but by the two reads of every request (the guard's member, who is asking), which
// read team_members in their one statement (D122). PostgreSQL keeps an admin in every organization
// (organization_members_keep_an_admin, D38). A member deactivated (D74) is still read as the owner of
// their work, by name, and listed; it is no one's member otherwise: not signed in as, not given a
// role, a team or defaults, not invited.
export abstract class MemberRepository {
  // The user's member: of their first organization (a person belongs to one, D62); null for a user
  // who is a member of none, or was deactivated.
  // With their teams, in the same statement (D122): every request of the dashboard reads it.
  // With their teams and their user's entitlements, in the same statement (D122, D185): every request
  // of the dashboard reads it, and a request in an organization needs `online`.
  abstract findCurrentOfUser(userId: string): Promise<MemberAccess | null>;

  // The member a user is in the tenant a route names, still there, with their teams and their
  // user's entitlements; null when they are none there. One statement, as findCurrentOfUser.
  abstract findInTenant(userId: string, tenant: TenantRef): Promise<MemberAccess | null>;

  // Who is asking, for the dashboard, in one statement (D122): the user, whether a super admin, and
  // that same member with their organization's name and their teams by name; null for no user.
  abstract meOf(userId: string): Promise<MeView | null>;

  // The organization's members, by name, the deactivated last.
  abstract list(tenant: TenantRef): Promise<MemberRecord[]>;

  abstract findRecord(tenant: TenantRef, memberId: string): Promise<MemberRecord | null>;

  // A member of the organization and their user, deactivated or not; null for another
  // organization's.
  abstract findAccount(tenant: TenantRef, memberId: string): Promise<MemberAccount | null>;

  // Whether the member is one of the organization's, not deactivated: another organization's is not
  // found (D40).
  abstract isOfOrganization(tenant: TenantRef, memberId: string): Promise<boolean>;

  // Sets the member's role: the count of rows written (0: no such member in the organization), or
  // null when it would leave the organization with no admin, which PostgreSQL refuses (D38).
  abstract setRole(
    tenant: TenantRef,
    memberId: string,
    role: OrganizationRole,
  ): Promise<number | null>;

  // Every member of the tenant by name, deactivated ones too — its owner alone in a person's own —:
  // whom its figures count (Outcomes). No role: a person's own tenant has none.
  abstract namesIn(tenant: TenantRef): Promise<OwnerView[]>;

  // The organization's members among these ids, as the owners of their work, by id.
  abstract ownersOf(
    tenant: TenantRef,
    memberIds: readonly string[],
  ): Promise<ReadonlyMap<string, OwnerView>>;

  // Every member not deactivated, as the owner of what each one is given at start (their built-in
  // connectors).
  abstract owners(): Promise<OwnerRef[]>;

  // The person a member is (D175): the user their Runner is the Runner of; null for no such member.
  abstract userIdOf(owner: OwnerRef): Promise<string | null>;

  // The person each of these members of the tenant is, in one statement: a member not found is not
  // there.
  abstract userIdsOf(tenant: TenantRef, memberIds: readonly string[]): Promise<MemberUser[]>;

  // The person's memberships still there, in every tenant of theirs (D175): their own and their
  // organization's, the oldest first — the owners their Runner works for.
  abstract ownersOfUser(userId: string): Promise<OwnerRef[]>;

  // The members not deactivated of every organization, counted by organization and role (D114).
  abstract countByOrganizationAndRole(): Promise<OrganizationRoleCount[]>;

  // The member of the organization whose user has this email; null for a person who is not one, or
  // was deactivated (an invitation makes them one again).
  abstract inviteeOf(tenant: TenantRef, email: string): Promise<InviteeRecord | null>;

  // Creates the member when no row has its id; an existing one keeps its role. True when it was
  // created now.
  abstract ensure(member: MemberInput): Promise<boolean>;

  // The user's member of the organization, made with the role when they are not one, or made one again
  // with it when they were deactivated; an existing member keeps their role. Joins the
  // transaction open in the call (Transactions).
  abstract admit(membership: MembershipInput): Promise<string>;

  // A person's member in their own tenant, with no role, in the transaction open in the call;
  // its id. A second is refused by PostgreSQL (members_one_personal_tenant_per_person).
  abstract admitPersonal(tenant: TenantRef, userId: string): Promise<string>;

  // A person's own tenant; null for a super admin, who has none.
  abstract findPersonalTenant(userId: string): Promise<TenantRef | null>;

  // Deactivates the member (D74), at this instant: the count of rows written (0: no such member, or
  // one already deactivated), or null when it would leave the organization with no admin, which
  // PostgreSQL refuses (D38). Joins the transaction open in the call.
  abstract deactivate(tenant: TenantRef, memberId: string, at: Date): Promise<number | null>;
}
