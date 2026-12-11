import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { FakeMember, FakeTeam, FakeTenant, FakeUser } from './world.interface';

// The acme world (D172): written by hand, typed by the contracts, apart from the dashboard's test
// fixtures. Never a real company's or person's data: acme, and example.com's addresses.

// The example person, whose email and password the fake prints at its start: they have their own
// tenant and are an admin of Acme.
export const EXAMPLE_PERSON: FakeUser = {
  id: 'user-robin',
  name: 'Robin Example',
  email: 'robin@acme.example.com',
  password: 'acme-example-password',
};

// Their colleague in Acme's team, a member who signs in too.
export const COLLEAGUE: FakeUser = {
  id: 'user-sam',
  name: 'Sam Rivera',
  email: 'sam@acme.example.com',
  password: 'acme-colleague-password',
};

export const PERSONAL_TENANT: FakeTenant = { id: 'tenant-robin', kind: 'personal', name: null };
export const ACME_TENANT: FakeTenant = { id: 'tenant-acme', kind: 'organization', name: 'Acme' };

export const ROBIN_IN_ACME: FakeMember = {
  id: 'member-robin-acme',
  userId: EXAMPLE_PERSON.id,
  tenantId: ACME_TENANT.id,
  role: 'admin',
};
export const SAM_IN_ACME: FakeMember = {
  id: 'member-sam-acme',
  userId: COLLEAGUE.id,
  tenantId: ACME_TENANT.id,
  role: 'member',
};
export const ROBIN_ALONE: FakeMember = {
  id: 'member-robin-own',
  userId: EXAMPLE_PERSON.id,
  tenantId: PERSONAL_TENANT.id,
  role: null,
};

export const ACME_TEAM: FakeTeam = {
  id: 'team-platform',
  tenantId: ACME_TENANT.id,
  name: 'Platform',
  members: [
    { memberId: ROBIN_IN_ACME.id, role: 'admin' },
    { memberId: SAM_IN_ACME.id, role: 'member' },
  ],
};

// The ids the domains of the example share, so that a run names its project and a Builder ticket its
// plan: each domain builds its own rows, from these.
export const ACME_IDS = {
  storefront: 'project-storefront',
  ledger: 'project-ledger',
  checkoutPlan: 'plan-checkout',
  builderCheckout: 'builder-acme-101',
  builderLedger: 'builder-acme-102',
  triageEnded: 'run-triage-ended',
  plannerEnded: 'run-planner-ended',
  resolverRunning: 'run-resolver-running',
  resolverFailed: 'run-resolver-failed',
  permissionRequest: 'permission-acme-1',
  triageActor: 'actor-triage',
  resolverActor: 'actor-resolver',
  plannerActor: 'actor-planner',
  publisherActor: 'actor-publisher',
  harness: 'harness-claude',
  jiraConnector: 'connector-jira',
  codeHostConnector: 'connector-github',
} as const;

// The tickets of the example on its tracker, by key.
export const ACME_TICKETS = {
  checkout: 'ACME-101',
  ledger: 'ACME-102',
  bug: 'ACME-103',
} as const;

// The example's project on its tracker, whose key its tickets start with (ACME-101).
export const ACME_TRACKER_PROJECT = 'ACME';

// The repositories of the example's projects on its code host.
export const ACME_REPOSITORIES = {
  storefront: 'acme/storefront',
  ledger: 'acme/ledger',
} as const;

// The machine the example's Runner is named after, once one is paired.
export const EXAMPLE_MACHINE = 'acme-laptop';

// A person's own tenant comes first in their list.
export const TENANT_KIND_ORDER: Record<TenantKind, number> = { personal: 0, organization: 1 };

// The prefixes of the ids of the users and the members a write makes (AcmeWorld.nextId).
export const USER_ID_PREFIX = 'user';
export const MEMBER_ID_PREFIX = 'member';
