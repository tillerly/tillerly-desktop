import type { Prisma, PrismaClient } from '../../src/generated/prisma/client';
import { TENANT_KIND } from '../../src/tenants/tenants.constants';
import { ENTITLEMENT, ENTITLEMENT_GIVER } from '../../src/entitlements/entitlements.constants';

// The people and organizations a test puts in its database, as PostgreSQL wants them: a person with
// their own tenant, an organization made and deleted, and a person's own tenant read.
//
// An organization a test makes: its name, and its id when the test names it.
export interface OrganizationFixture {
  id?: string;
  name: string;
}

// A row's id, as the helpers below answer it.
export interface CreatedRow {
  id: string;
}

// A person, as PostgreSQL wants every user but a super admin: the user, their own tenant, their member
// in it and its settings, in one transaction — users_have_a_personal_tenant checks at its commit —, and
// online, as a person who registered is (D185): the rows PeopleService.make writes (D199), which
// people.spec.ts compares.
export const createPerson = (
  prisma: PrismaClient,
  user: Prisma.UserCreateInput,
): Promise<CreatedRow> =>
  prisma.$transaction(async (tx) => {
    const created = await tx.user.create({ data: user, select: { id: true } });
    await tx.tenant.create({
      data: {
        kind: TENANT_KIND.personal,
        members: { create: { userId: created.id } },
        settings: { create: {} },
      },
    });
    await tx.userEntitlement.create({
      data: {
        userId: created.id,
        entitlement: ENTITLEMENT.online,
        givenBy: ENTITLEMENT_GIVER.registration,
      },
    });
    return created;
  });

// An organization with its tenant of the same id, an id made when none is given.
export const createOrganization = async (
  prisma: PrismaClient,
  organization: OrganizationFixture,
): Promise<CreatedRow> => {
  const tenant = await prisma.tenant.create({
    data: {
      id: organization.id,
      kind: TENANT_KIND.organization,
      organization: { create: { name: organization.name } },
    },
    select: { id: true },
  });
  return tenant;
};

// An organization deleted with everything of it: its tenant, whose cascade takes its rows.
export const deleteOrganization = async (prisma: PrismaClient, id: string): Promise<void> => {
  await prisma.tenant.delete({ where: { id } });
};

// A person's member in their own tenant: what `GET /api/me` names in it (D69).
export const personalMemberOf = async (prisma: PrismaClient, userId: string): Promise<string> =>
  (
    await prisma.member.findFirstOrThrow({
      where: { userId, tenantKind: TENANT_KIND.personal },
      select: { id: true },
    })
  ).id;

// A person's own tenant's id.
export const personalTenantOf = async (prisma: PrismaClient, userId: string): Promise<string> =>
  (
    await prisma.member.findFirstOrThrow({
      where: { userId, tenantKind: TENANT_KIND.personal },
      select: { tenantId: true },
    })
  ).tenantId;
