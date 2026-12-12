import type { Prisma } from '../../generated/prisma/client';
import { TENANT_KIND } from '../../tenants/tenants.constants';

// The pieces of the members' queries: a user's first membership, their tenants in GET /api/me's
// order, a member still there (D74), and a member of an organization or of their own tenant (D174).
//
// A user's first organization: the membership made first, by its id when made in the same instant.
export const FIRST_MEMBERSHIP = [
  { createdAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.MemberOrderByWithRelationInput[];

// A user's tenants as GET /api/me lists them: their own first (the enum's order), then by when
// they joined.
export const TENANTS_ORDER = [
  { tenantKind: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.MemberOrderByWithRelationInput[];

// A member still there: not deactivated (D74).
export const PRESENT = { removedAt: null } satisfies Prisma.MemberWhereInput;

// A member of an organization (D174): the person's organization, as an invitation accepted and the
// platform's registry read it.
export const IN_AN_ORGANIZATION = {
  tenantKind: TENANT_KIND.organization,
} satisfies Prisma.MemberWhereInput;

// A person's member in their own tenant: one per person (members_one_personal_tenant_per_person).
export const IN_THEIR_OWN_TENANT = {
  tenantKind: TENANT_KIND.personal,
} satisfies Prisma.MemberWhereInput;
