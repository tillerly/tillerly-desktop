import type { OrganizationRole } from '@tillerly/contracts/members/members.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';

// The people of the acme world (D172): records of the fake's own, never an answer — each view the
// dashboard reads is built from them by a builder.

// A person who may sign in: the example person's password is printed at the fake's start.
export interface FakeUser {
  id: string;
  name: string;
  email: string;
  password: string;
}

// A tenant: a person's own, or an organization (D174).
export interface FakeTenant {
  id: string;
  kind: TenantKind;
  // The organization's name; null for a person's own, which the dashboard calls "Personal".
  name: string | null;
}

// A person's membership of a tenant: their role in an organization, none in their own.
export interface FakeMember {
  id: string;
  userId: string;
  tenantId: string;
  role: OrganizationRole | null;
}

// A team of an organization, and who is in it with which role.
export interface FakeTeam {
  id: string;
  tenantId: string;
  name: string;
  members: FakeTeamSeat[];
}

export interface FakeTeamSeat {
  memberId: string;
  role: OrganizationRole;
}

// Who is asking, in the tenant the request acts in: the person, the tenant and their member of it.
export interface PersonInTenant {
  user: FakeUser;
  tenant: FakeTenant;
  member: FakeMember;
}

// The facts a domain's example data is built from when the world starts or is reset: the tenant, its
// members, and the instant the world began, which every date of the example is counted back from.
export interface TenantSeed {
  tenant: FakeTenant;
  members: FakeMember[];
  startedAt: Date;
}
