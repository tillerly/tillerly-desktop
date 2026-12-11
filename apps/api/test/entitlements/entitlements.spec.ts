import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { entitlementsOver, migratedDatabase, type TestDatabase } from '../integration/database';
import { createPerson } from '../integration/tenant-rows';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { EntitlementsService } from '../../src/entitlements/entitlements.service';

// The users' entitlements (D185) on PostgreSQL: what each giver gives, given once, and the one
// person of a machine.

let db: TestDatabase;
let entitlements: EntitlementsService;

beforeAll(async () => {
  db = await migratedDatabase();
  entitlements = entitlementsOver(db.prisma);
}, 60_000);

afterAll(() => db.close());

const personNamed = async (name: string): Promise<string> =>
  (await createPerson(db.prisma, { email: `${name}@acme.example`, name })).id;

const rowsOf = (userId: string) =>
  db.prisma.userEntitlement.findMany({
    where: { userId },
    select: { entitlement: true, givenBy: true, givenAt: true },
    orderBy: { entitlement: 'asc' },
  });

describe('EntitlementsService over PostgreSQL (D185)', () => {
  test('Given the development seed, when it has run, then its developer holds online, given by the seed', async () => {
    expect(await entitlements.heldBy(DEVELOPMENT_SEED.userId)).toEqual(['online']);
    expect((await rowsOf(DEVELOPMENT_SEED.userId))[0]?.givenBy).toBe('development_seed');
  });

  test('Given a user holding online, when an invitation gives it again, then the row first given stays — when, and by what', async () => {
    const ada = await personNamed('ada-online');
    const before = await rowsOf(ada);

    await entitlements.give(ada, 'invitation');

    expect(await rowsOf(ada)).toEqual(before);
  });

  test('Given a person, when the first local sign-in gives them local, then they hold both, in the enum’s order', async () => {
    const grace = await personNamed('grace-both');

    await entitlements.give(grace, 'first_start');

    expect(await entitlements.heldBy(grace)).toEqual(['local', 'online']);
    expect(await entitlements.localPerson()).toBe(grace);
    await db.prisma.userEntitlement.deleteMany({ where: { entitlement: 'local' } });
  });

  test('Given two people, when local is given to both at once, then one holds it: one person per installation', async () => {
    const people = await Promise.all([personNamed('one-local'), personNamed('two-local')]);

    const given = await Promise.allSettled(
      people.map((userId) => entitlements.give(userId, 'first_start')),
    );

    expect(given.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(await db.prisma.userEntitlement.count({ where: { entitlement: 'local' } })).toBe(1);
    await db.prisma.userEntitlement.deleteMany({ where: { entitlement: 'local' } });
  });

  test('Given a row that pairs local with another giver, or online with the first start, when it is written, then PostgreSQL refuses it (user_entitlements_local_by_first_start)', async () => {
    const linus = await personNamed('linus-check');

    await expect(
      db.prisma.userEntitlement.create({
        data: { userId: linus, entitlement: 'local', givenBy: 'registration' },
      }),
    ).rejects.toThrow(/user_entitlements_local_by_first_start/);
    await expect(
      db.prisma.userEntitlement.update({
        where: { userId_entitlement: { userId: linus, entitlement: 'online' } },
        data: { givenBy: 'first_start' },
      }),
    ).rejects.toThrow(/user_entitlements_local_by_first_start/);
  });
});
