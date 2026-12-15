import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ENTITLEMENT_GIVER } from '../../src/entitlements/entitlements.constants';
import type { PeopleService } from '../../src/people/people.service';
import { migratedDatabase, tenancyOver, type TestDatabase } from './database';
import { createPerson } from './tenant-rows';

// Where a person is born (D199), on a migrated PostgreSQL database: the user, their entitlement and
// their own tenant with its member and its settings, in one unit of work of its own or a part of the
// caller's; an email taken makes nobody; the tests' createPerson writes the same rows.
let db: TestDatabase;
let people: PeopleService;

const PASSWORD_HASH = 'scrypt$not-a-real-hash';

const newUser = (email: string) => ({ email, name: 'Ada', passwordHash: PASSWORD_HASH });

// What a person's birth writes, read by their user: their entitlements, and each member they are
// with its tenant's kind and settings.
const rowsOf = async (userId: string) => ({
  entitlements: await db.prisma.userEntitlement.findMany({
    where: { userId },
    select: { entitlement: true, givenBy: true },
  }),
  members: await db.prisma.member.findMany({
    where: { userId },
    select: {
      tenantKind: true,
      role: true,
      tenant: { select: { kind: true, settings: { select: { logRetentionDays: true } } } },
    },
  }),
});

// A person's own tenant, as their birth writes it: their member with no role, the column's default
// retention.
const OWN_TENANT = [
  {
    tenantKind: 'personal',
    role: null,
    tenant: { kind: 'personal', settings: { logRetentionDays: 30 } },
  },
];

// Every row a birth may write, counted.
const counts = async () => ({
  users: await db.prisma.user.count(),
  entitlements: await db.prisma.userEntitlement.count(),
  tenants: await db.prisma.tenant.count(),
  members: await db.prisma.member.count(),
  settings: await db.prisma.tenantSettings.count(),
});

beforeEach(async () => {
  db = await migratedDatabase({ seeded: false });
  people = tenancyOver(db.prisma, db.transactions).people;
});

afterEach(async () => {
  await db.close();
});

describe('A person born, on a migrated PostgreSQL database', () => {
  test('Given a new email, when a registration makes the person, then they are online by the registration, with their own tenant, its member and its settings, and the answer names that member', async () => {
    const born = await people.make(newUser('ada@example.com'), ENTITLEMENT_GIVER.registration);

    const userId = born?.userId ?? '';
    expect(await rowsOf(userId)).toEqual({
      entitlements: [{ entitlement: 'online', givenBy: 'registration' }],
      members: OWN_TENANT,
    });
    const member = await db.prisma.member.findFirstOrThrow({
      where: { userId },
      select: { id: true, tenantId: true },
    });
    expect(born?.owner).toEqual({ tenantId: member.tenantId, memberId: member.id });
  });

  test('Given a new email, when an invitation’s join makes the person, then their entitlement is the invitation’s', async () => {
    const born = await people.make(newUser('grace@example.com'), ENTITLEMENT_GIVER.invitation);

    expect((await rowsOf(born?.userId ?? '')).entitlements).toEqual([
      { entitlement: 'online', givenBy: 'invitation' },
    ]);
  });

  test('Given an email that has a person already, when another is made with it, then nobody is born and nothing is written', async () => {
    await people.make(newUser('ada@example.com'), ENTITLEMENT_GIVER.registration);
    const before = await counts();

    const again = await people.make(newUser('ada@example.com'), ENTITLEMENT_GIVER.invitation);

    expect(again).toBeNull();
    expect(await counts()).toEqual(before);
  });

  test('Given the caller’s unit of work, when the person is born in it and the caller then fails, then nothing of the person is left', async () => {
    const failed = db.transactions.run(async () => {
      await people.make(newUser('ada@example.com'), ENTITLEMENT_GIVER.registration);
      throw new Error('the caller failed after the birth');
    });

    await expect(failed).rejects.toThrow('the caller failed after the birth');
    expect(await counts()).toEqual({
      users: 0,
      entitlements: 0,
      tenants: 0,
      members: 0,
      settings: 0,
    });
  });

  test('Given this machine’s first local sign-in, when the person of the machine is made, then they hold local by the first start, with their own tenant; a second is nobody', async () => {
    const person = { email: 'ada@localhost', name: 'ada', subject: 'local:ada' };

    const born = await people.makeLocal(person);

    expect(await rowsOf(born?.userId ?? '')).toEqual({
      entitlements: [{ entitlement: 'local', givenBy: 'first_start' }],
      members: OWN_TENANT,
    });
    expect(await people.makeLocal(person)).toBeNull();
    expect(await db.prisma.user.count()).toBe(1);
  });

  test('Given the development seed’s person, when they are ensured at two starts, then one person is online by the seed, with one own tenant', async () => {
    const developer = { id: 'developer-1', email: 'developer@localhost' };

    await people.ensureDeveloper(developer);
    await people.ensureDeveloper(developer);

    expect(await rowsOf(developer.id)).toEqual({
      entitlements: [{ entitlement: 'online', givenBy: 'development_seed' }],
      members: OWN_TENANT,
    });
    expect(await db.prisma.user.count()).toBe(1);
  });

  test('Given the tests’ createPerson, when it makes a person, then it writes the rows a registration’s birth writes, table by table', async () => {
    const born = await people.make(newUser('ada@example.com'), ENTITLEMENT_GIVER.registration);
    const made = await createPerson(db.prisma, {
      email: 'grace@example.com',
      name: 'Grace',
      subject: 'test:grace',
    });

    expect(await rowsOf(made.id)).toEqual(await rowsOf(born?.userId ?? ''));
  });
});
