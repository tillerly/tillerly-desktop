import type { Entitlement } from '../entitlements/entitlements.types';
import type { TeamRole } from '../teams/teams.types';
import type { SignedInUser } from '../tenancy/tenancy.interface';
import type { TenantKind } from '../tenants/tenants.types';
import type { AccessLevel, OrganizationRole } from './members.types';

interface MemberTeam {
  teamId: string;
  role: TeamRole;
}

// Who is asking: the member a request is signed in as, with their organization and teams.
export interface CurrentMember {
  userId: string;
  // The organization_members row: what every owner column points to.
  memberId: string;
  tenantId: string;
  // Whose the tenant is (D174): the routes and the roles it admits follow it.
  tenantKind: TenantKind;
  // Their role in an organization; none in their own tenant.
  organizationRole: OrganizationRole | null;
  teams: MemberTeam[];
}

// Whether a member may move another's work: who asks, whose work it is and the teams they are in.
export interface ReassignRightFacts {
  viewer: CurrentMember;
  ownerId: string;
  ownerTeamIds: readonly string[];
}

// A request once the member guard has read it: the user, and their member when they are one.
export interface MemberHolder {
  user?: SignedInUser;
  member?: CurrentMember;
  // The entitlements of the user, read with their member (D185): what OnlineGuard asks in an
  // organization, sending no statement more.
  entitlements?: Entitlement[];
}

// The member a request acts as and their user's entitlements, read in one statement (D122, D185).
export interface MemberAccess {
  member: CurrentMember;
  entitlements: Entitlement[];
}

// What the access of a route is decided on (D51).
export interface AccessFacts {
  level: AccessLevel;
  member: CurrentMember | null;
  // Whether the route names its tenant in the URL, and whether it is an organization's people's.
  tenantNamed: boolean;
  organizationOnly: boolean;
}

// A person an invitation names, when they are a member of its organization already: their teams.
export interface Invitee {
  memberId: string;
  // The role they have: an invitation into a team keeps it.
  role: OrganizationRole;
  teamIds: string[];
}

// A user in an organization with a role.
export interface MembershipInput {
  tenantId: string;
  userId: string;
  role: OrganizationRole;
}

// A membership written by its id when it is missing.
export interface MemberInput extends MembershipInput {
  id: string;
}

// A member of the organization, as Settings › Teams lists them: one deactivated last (D74), in no team.
// How many members not deactivated an organization has in one role: what the platform's list of
// organizations counts its admins and members by (D114).
export interface OrganizationRoleCount {
  organizationId: string;
  role: OrganizationRole;
  count: number;
}

// A member and their user: whom an admin's password link is for. Never answered.
export interface MemberAccount {
  id: string;
  userId: string;
  name: string;
  role: OrganizationRole;
  deactivated: boolean;
}

// A member and the person they are (D175): whose Runner runs their work.
export interface MemberUser {
  memberId: string;
  userId: string;
}
