import type { TeamInput, TeamMembershipInput, TeamStayRecord } from './teams.interface';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { OrganizationCount } from '../organizations/organizations.interface';
import type { TeamView } from './teams.types';

// The teams of an organization and their members (D27, D50), each membership a row from its joining
// to its leaving (D151). A member of another organization is
// refused by PostgreSQL (team_members_same_organization); a team's name is unique in its organization.
export abstract class TeamRepository {
  // Creates the team when no row has its id; an existing one is left as it is.
  abstract ensure(team: TeamInput): Promise<void>;

  // The teams of every organization, counted by organization (D114).
  abstract countByOrganization(): Promise<OrganizationCount[]>;

  // Whether the team is one of the organization's: another organization's is not found (D40).
  abstract isOfOrganization(tenant: TenantRef, teamId: string): Promise<boolean>;

  // Puts the member in the team when they are not in it; a member in it keeps their role. Joins the
  // transaction open in the call (Transactions).
  abstract ensureMember(membership: TeamMembershipInput): Promise<void>;

  // Every stay of every team of the organization, open or closed (D151).
  abstract staysOf(tenant: TenantRef): Promise<TeamStayRecord[]>;

  // The organization's teams with their members, by name.
  abstract list(tenant: TenantRef): Promise<TeamView[]>;

  abstract findView(tenant: TenantRef, teamId: string): Promise<TeamView | null>;

  // The new team; null when the organization already has one of that name.
  abstract create(tenant: TenantRef, name: string): Promise<TeamView | null>;

  // The count of rows written (0: no such team in the organization); null when the organization
  // already has a team of that name.
  abstract rename(tenant: TenantRef, teamId: string, name: string): Promise<number | null>;

  // Puts the member in the team with the role, or gives them the role when they are in it.
  abstract setMember(tenant: TenantRef, membership: TeamMembershipInput): Promise<void>;

  // Takes the member out of the organization's team at `at`, their row closed and kept (D151): the
  // count of rows closed (0: not in it).
  abstract removeMember(
    tenant: TenantRef,
    teamId: string,
    memberId: string,
    at: Date,
  ): Promise<number>;

  // The member out of every team of the organization at `at` (a deactivation), their rows closed
  // and kept. Joins the transaction open in the call.
  abstract removeFromAll(owner: OwnerRef, at: Date): Promise<void>;
}
