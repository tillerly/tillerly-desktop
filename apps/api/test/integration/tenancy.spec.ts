import { createPerson, createOrganization, deleteOrganization } from './tenant-rows';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ONE_ORGANIZATION_PER_PERSON } from '../../src/members/members.constants';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { DevelopmentSeedService } from '../../src/tenancy/development-seed.service';
import type { TenantSettingsService } from '../../src/tenant-settings/tenant-settings.service';
import type { OrganizationsService } from '../../src/organizations/organizations.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { AppConfig } from '../../src/config/config.interface';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import {
  entitlementsOver,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
  type TestTenancy,
} from './database';

// The tenancy on a migrated PostgreSQL database: the development seed — its person admin of its
// organization and team, signing in with `TILLERLY_DEV_PASSWORD`, nothing doubled at the next
// start, a new password taken, nothing written in production — and its `prepare` by environment
// (D115); the constraints of the tenancy tables held by PostgreSQL: one organization per person, a
// team's members of its organization, one open invitation per person, an organization never without
// an admin (D37, D38), a member who owns a run not removed.
let db: TestDatabase;
let tenancy: TestTenancy;

// The development seed as a start of development runs it: the development user of this email, with the
// password of TILLERLY_DEV_PASSWORD (D115).
const seed = (email = 'ada@example.com', password = TEST_DEV_PASSWORD) =>
  tenancy.seed.ensure(email, password);

beforeEach(async () => {
  db = await migratedDatabase({ seeded: false });
  tenancy = tenancyOver(db.prisma);
});

afterEach(async () => {
  await db.close();
});

describe('The development seed, on a migrated PostgreSQL database', () => {
  test('Given a fresh database, when the seed runs, then the development user is admin of its organization and of its team, and signs in with TILLERLY_DEV_PASSWORD', async () => {
    await seed();

    expect(await tenancy.users.userWithPassword('ada@example.com', TEST_DEV_PASSWORD)).toBe(
      DEVELOPMENT_SEED.userId,
    );
    expect(await tenancy.members.currentOfUser(DEVELOPMENT_SEED.userId)).toEqual({
      userId: DEVELOPMENT_SEED.userId,
      memberId: DEVELOPMENT_SEED.memberId,
      tenantId: DEVELOPMENT_SEED.organizationId,
      tenantKind: 'organization',
      organizationRole: 'admin',
      teams: [{ teamId: DEVELOPMENT_SEED.teamId, role: 'admin' }],
    });
  });

  test('Given the seed ran, when the service starts again with another email, then nothing is doubled and the development user keeps the email of the first start', async () => {
    await seed();
    await seed('grace@example.com');

    expect(await db.prisma.organization.count()).toBe(1);
    expect(await db.prisma.team.count()).toBe(1);
    expect(await db.prisma.member.count({ where: { tenantKind: 'organization' } })).toBe(1);
    // The development user's own tenant, made once.
    expect(await db.prisma.member.count({ where: { tenantKind: 'personal' } })).toBe(1);
    expect(await db.prisma.tenant.count({ where: { kind: 'personal' } })).toBe(1);
    expect(await db.prisma.teamMember.count()).toBe(1);
    expect(
      await db.prisma.user.findMany({ select: { id: true, email: true, subject: true } }),
    ).toEqual([
      { id: DEVELOPMENT_SEED.userId, email: 'ada@example.com', subject: 'dev:ada@example.com' },
    ]);
  });

  test('Given the seed ran, when the service starts again with another TILLERLY_DEV_PASSWORD, then the development user signs in with the new one only', async () => {
    await seed();
    await seed('ada@example.com', 'another development password');

    expect(
      await tenancy.users.userWithPassword('ada@example.com', 'another development password'),
    ).toBe(DEVELOPMENT_SEED.userId);
    expect(await tenancy.users.userWithPassword('ada@example.com', TEST_DEV_PASSWORD)).toBeNull();
  });

  test('Given an admin removed the development user from the seed team, when the service starts again, then they stay out of it: the seed adds them once, with the development user', async () => {
    await seed();
    await db.prisma.teamMember.deleteMany({ where: { memberId: DEVELOPMENT_SEED.memberId } });

    await seed();

    expect(await db.prisma.teamMember.count()).toBe(0);
  });

  test("Given the production environment, when the start prepares, then the seed writes nothing: online, organizations are the platform's (D114)", async () => {
    const production = new DevelopmentSeedService(
      { ensure: () => Promise.reject(new Error('written')) } as unknown as OrganizationsService,
      {
        ensureFor: () => Promise.reject(new Error('written')),
      } as unknown as TenantSettingsService,
      tenancy.teams,
      tenancy.users,
      tenancy.members,
      tenancy.tenants,
      entitlementsOver(db.prisma, db.transactions),
      db.transactions,
      { environment: 'production', devUserEmail: 'a@example.com', devPassword: '' } as AppConfig,
    );

    await production.prepare();

    expect(await db.prisma.organization.count()).toBe(0);
    expect(await db.prisma.user.count()).toBe(0);
  });

  test("Given development, when the start prepares, then the seed runs with the configuration's email and password", async () => {
    await tenancy.seed.prepare();

    expect(await tenancy.users.userWithPassword('developer@localhost', TEST_DEV_PASSWORD)).toBe(
      DEVELOPMENT_SEED.userId,
    );
  });
});

// Prisma's PostgreSQL adapter reports a trigger's RAISE EXCEPTION as a database error (P2039), its text
// in the error's metadata (PrismaErrorsUtils.isTriggerRefusal reads it): the refusal is told from a
// missing row by the same write succeeding for a member of the team's organization.
describe('The constraints of the tenancy tables', () => {
  const otherOrganization = async () => {
    await createOrganization(db.prisma, { id: 'organization-other', name: 'Other' });
    await createPerson(db.prisma, {
      id: 'user-other',
      subject: 'dev:other',
      email: 'other@example.com',
      name: 'Other',
    });
    await db.prisma.member.create({
      data: {
        id: 'member-other',
        tenantId: 'organization-other',
        tenantKind: 'organization',
        userId: 'user-other',
        role: 'member',
      },
    });
  };

  test('Given a member of another organization, when they are put in a team, then PostgreSQL refuses it', async () => {
    await seed();
    await otherOrganization();
    await db.prisma.team.create({
      data: { id: 'team-other', organizationId: 'organization-other', name: 'Other' },
    });

    await expect(
      db.prisma.teamMember.create({
        data: { teamId: DEVELOPMENT_SEED.teamId, memberId: 'member-other', role: 'member' },
      }),
    ).rejects.toThrow('TEAM_MEMBER_OF_ANOTHER_ORGANIZATION');
    await db.prisma.teamMember.create({
      data: { teamId: 'team-other', memberId: 'member-other', role: 'member' },
    });
    expect(await db.prisma.teamMember.count({ where: { memberId: 'member-other' } })).toBe(1);
  });

  test('Given a person who is a member of one organization, when they are made a member of another, then PostgreSQL refuses it by the index of one organization per person', async () => {
    await seed();
    await otherOrganization();

    const refused = await db.prisma.member
      .create({
        data: {
          tenantId: 'organization-other',
          tenantKind: 'organization',
          userId: DEVELOPMENT_SEED.userId,
          role: 'member',
        },
      })
      .then(
        () => false,
        (error: unknown) =>
          new PrismaErrorsUtils().isUniqueViolationOf(error, ONE_ORGANIZATION_PER_PERSON),
      );

    expect(refused).toBe(true);
    expect(
      await db.prisma.member.count({
        where: { userId: DEVELOPMENT_SEED.userId, tenantKind: 'organization' },
      }),
    ).toBe(1);
  });

  test('Given a member of another organization, when a team member is moved to them, then PostgreSQL refuses it', async () => {
    await seed();
    await otherOrganization();

    await expect(
      db.prisma.teamMember.updateMany({
        where: { teamId: DEVELOPMENT_SEED.teamId, memberId: DEVELOPMENT_SEED.memberId },
        data: { memberId: 'member-other' },
      }),
    ).rejects.toThrow('TEAM_MEMBER_OF_ANOTHER_ORGANIZATION');
    expect(await db.prisma.teamMember.findMany({ select: { memberId: true } })).toEqual([
      { memberId: DEVELOPMENT_SEED.memberId },
    ]);
  });

  const invite = (id: string) =>
    db.prisma.invitation.create({
      data: {
        id,
        organizationId: DEVELOPMENT_SEED.organizationId,
        organizationRole: 'member',
        teamId: DEVELOPMENT_SEED.teamId,
        teamRole: 'member',
        email: 'grace@example.com',
        tokenHash: `hash-${id}`,
        invitedById: DEVELOPMENT_SEED.userId,
        expiresAt: new Date('2026-10-14T00:00:00Z'),
      },
    });

  test('Given an open invitation, when the same person is invited to the same organization again, then PostgreSQL refuses it', async () => {
    await seed();
    await invite('invitation-1');

    await expect(invite('invitation-2')).rejects.toThrow('invitations_one_open_per_email');
  });

  test('Given a revoked invitation, when the same person is invited again, then the new one is kept', async () => {
    await seed();
    await invite('invitation-1');
    await db.prisma.invitation.update({
      where: { id: 'invitation-1' },
      data: { revokedAt: new Date('2026-10-08T00:00:00Z') },
    });

    await invite('invitation-2');

    expect(await db.prisma.invitation.count()).toBe(2);
  });
});

describe('The platform constraints of 5.2a (D37, D38)', () => {
  const invitation = (change: Record<string, string | null> = {}) =>
    db.prisma.invitation.create({
      data: {
        organizationId: DEVELOPMENT_SEED.organizationId,
        organizationRole: 'member',
        teamId: DEVELOPMENT_SEED.teamId,
        teamRole: 'member',
        email: 'grace@example.com',
        tokenHash: `hash-${Math.random()}`,
        invitedById: DEVELOPMENT_SEED.userId,
        expiresAt: new Date('2026-10-14T00:00:00Z'),
        ...change,
      } as Parameters<typeof db.prisma.invitation.create>[0]['data'],
    });

  test('Given an invitation to the organization only, when it is written, then it is kept without a team role', async () => {
    await seed();

    await invitation({ teamId: null, teamRole: null });

    expect(await db.prisma.invitation.count()).toBe(1);
  });

  test('Given a team without its role, or a team role without a team, when an invitation is written, then PostgreSQL refuses it', async () => {
    await seed();

    await expect(invitation({ teamRole: null })).rejects.toThrow('invitations_team_role_with_team');
    await expect(invitation({ teamId: null })).rejects.toThrow('invitations_team_role_with_team');
    expect(await db.prisma.invitation.count()).toBe(0);
  });

  test('Given a team of another organization, when an invitation names it, then PostgreSQL refuses it', async () => {
    await seed();
    await createOrganization(db.prisma, { id: 'organization-other', name: 'Other' });
    await db.prisma.team.create({
      data: { id: 'team-other', organizationId: 'organization-other', name: 'Other' },
    });

    await expect(invitation({ teamId: 'team-other' })).rejects.toThrow(
      'INVITATION_TEAM_OF_ANOTHER_ORGANIZATION',
    );
    await invitation({ organizationId: 'organization-other', teamId: 'team-other' });
    expect(await db.prisma.invitation.count()).toBe(1);
  });

  const secondAdmin = async () => {
    const user = await createPerson(db.prisma, {
      subject: 'dev:grace',
      email: 'grace@example.com',
      name: 'Grace',
    });
    return db.prisma.member.create({
      data: {
        tenantId: DEVELOPMENT_SEED.organizationId,
        tenantKind: 'organization',
        userId: user.id,
        role: 'admin',
      },
      select: { id: true },
    });
  };

  test('Given the only admin of an organization, when they are demoted or removed, then PostgreSQL refuses it', async () => {
    await seed();
    const only = { id: DEVELOPMENT_SEED.memberId };

    await expect(
      db.prisma.member.update({ where: only, data: { role: 'member' } }),
    ).rejects.toThrow('ORGANIZATION_WITHOUT_ADMIN');
    await expect(db.prisma.member.delete({ where: only })).rejects.toThrow(
      'ORGANIZATION_WITHOUT_ADMIN',
    );
    expect(await db.prisma.member.count({ where: { role: 'admin' } })).toBe(1);
  });

  test('Given a second admin, when the first is demoted, then it is kept: the organization still has an admin', async () => {
    await seed();
    await secondAdmin();

    await db.prisma.member.update({
      where: { id: DEVELOPMENT_SEED.memberId },
      data: { role: 'member' },
    });

    expect(await db.prisma.member.count({ where: { role: 'admin' } })).toBe(1);
  });

  test('Given a member who owns a run, when they are removed, then PostgreSQL refuses it; when their organization is deleted, then the run goes with it', async () => {
    await seed();
    const second = await secondAdmin();
    const actor = await db.prisma.actor.create({
      data: { type: 'triage', name: 'Triage', description: '' },
      select: { id: true },
    });
    await db.prisma.run.create({
      data: {
        tenantId: DEVELOPMENT_SEED.organizationId,
        memberId: second.id,
        actorId: actor.id,
        slot: 1,
        trigger: 'manual',
      },
    });

    await expect(db.prisma.member.delete({ where: second })).rejects.toThrow();
    await deleteOrganization(db.prisma, DEVELOPMENT_SEED.organizationId);

    expect(await db.prisma.run.count()).toBe(0);
    // Its members go with its tenant; each person keeps their own.
    expect(await db.prisma.member.count({ where: { tenantKind: 'organization' } })).toBe(0);
  });

  test('Given an organization with its only admin, when the organization is deleted, then its members go with it', async () => {
    await seed();

    await deleteOrganization(db.prisma, DEVELOPMENT_SEED.organizationId);

    expect(await db.prisma.member.count({ where: { tenantKind: 'organization' } })).toBe(0);
    expect(await db.prisma.member.count({ where: { tenantKind: 'personal' } })).toBe(1);
  });
});
