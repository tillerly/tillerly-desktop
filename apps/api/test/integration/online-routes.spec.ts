import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { UsersService } from '../../src/users/users.service';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { get, meOf, newEmail, post } from './own-way-in';

// The guard of the phase 2 on a hosted API (D185): a user without `online` is refused whatever acts in an organization — its routes of before, its twins, its settings —, and keeps
// what is theirs alone — who they are, their own tenant.

let app: IsolationApp;
let cookie: string;
let personalTenantId: string;

beforeAll(async () => {
  app = await startIsolationApp();
  cookie = (
    await post(app, '/api/sign-in', { email: 'developer@localhost', password: TEST_DEV_PASSWORD })
  ).cookie;
  personalTenantId = (
    await app.db.prisma.member.findFirstOrThrow({
      where: { userId: DEVELOPMENT_SEED.userId, tenantKind: 'personal' },
      select: { tenantId: true },
    })
  ).tenantId;
}, 120_000);

afterAll(() => app.close());

const codeOf = (text: string): unknown => (JSON.parse(text) as { code: unknown }).code;

describe('A user without online on a hosted API (D185)', () => {
  test('Given the person of the development seed, online, when they read the organization, then it answers', async () => {
    expect((await get(app, '/api/plans', cookie)).status).toBe(200);
    expect(
      (await get(app, `/api/tenants/${DEVELOPMENT_SEED.organizationId}/settings`, cookie)).status,
    ).toBe(200);
  });

  test("Given the online of the development seed's person taken back, when they act in their organization, then each request is refused ONLINE_ENTITLEMENT_REQUIRED; who they are and their own tenant stay theirs", async () => {
    await app.db.prisma.userEntitlement.deleteMany({ where: { userId: DEVELOPMENT_SEED.userId } });

    const refused = await Promise.all([
      get(app, '/api/plans', cookie),
      get(app, `/api/tenants/${DEVELOPMENT_SEED.organizationId}/plans`, cookie),
      get(app, `/api/tenants/${DEVELOPMENT_SEED.organizationId}/settings`, cookie),
      get(app, `/api/tenants/${DEVELOPMENT_SEED.organizationId}/teams`, cookie),
    ]);
    const theirs = await Promise.all([
      get(app, `/api/tenants/${personalTenantId}/settings`, cookie),
      get(app, `/api/tenants/${personalTenantId}/plans`, cookie),
    ]);

    expect(refused.map(({ status, text }) => [status, codeOf(text)])).toEqual([
      [403, 'ONLINE_ENTITLEMENT_REQUIRED'],
      [403, 'ONLINE_ENTITLEMENT_REQUIRED'],
      [403, 'ONLINE_ENTITLEMENT_REQUIRED'],
      [403, 'ONLINE_ENTITLEMENT_REQUIRED'],
    ]);
    expect(theirs.map(({ status }) => status)).toEqual([200, 200]);
    expect((await meOf(app, cookie)).entitlements).toEqual([]);
  });
});

describe("Changing one's password, a route of the phase 2 a super admin keeps", () => {
  const SUPER_ADMIN_PASSWORD = 'a super admin password of the tests';

  test('Given a super admin, who holds no entitlement, when they change their password, then the guard lets them through: their password is changed, as from the control panel', async () => {
    const users = app.get(UsersService);
    const email = newEmail('super-admin');
    const made = await users.createSuperAdmin({ email, name: 'Rhea' });
    await users.setPasswordHash(made?.id ?? '', await users.hashOf(SUPER_ADMIN_PASSWORD));
    const superAdmin = (await post(app, '/api/sign-in', { email, password: SUPER_ADMIN_PASSWORD }))
      .cookie;

    const changed = await post(
      app,
      '/api/me/password',
      { current: SUPER_ADMIN_PASSWORD, password: `${SUPER_ADMIN_PASSWORD} again` },
      superAdmin,
    );

    expect(changed.status).toBe(204);
    expect((await meOf(app, superAdmin)).entitlements).toEqual([]);
  });

  test('Given a user online, when they change their password, then it answers; their online taken back, it is refused ONLINE_ENTITLEMENT_REQUIRED and the password is the one it was', async () => {
    // Online again, whether the case before took it back or not.
    await app.db.prisma.userEntitlement.upsert({
      where: { userId_entitlement: { userId: DEVELOPMENT_SEED.userId, entitlement: 'online' } },
      create: {
        userId: DEVELOPMENT_SEED.userId,
        entitlement: 'online',
        givenBy: 'development_seed',
      },
      update: {},
    });
    const kept = await post(
      app,
      '/api/me/password',
      { current: TEST_DEV_PASSWORD, password: TEST_DEV_PASSWORD },
      cookie,
    );
    await app.db.prisma.userEntitlement.deleteMany({ where: { userId: DEVELOPMENT_SEED.userId } });

    const refused = await post(
      app,
      '/api/me/password',
      { current: TEST_DEV_PASSWORD, password: `${TEST_DEV_PASSWORD} changed` },
      cookie,
    );

    expect(kept.status).toBe(204);
    expect([refused.status, codeOf(refused.text)]).toEqual([403, 'ONLINE_ENTITLEMENT_REQUIRED']);
    expect(
      (
        await post(app, '/api/sign-in', {
          email: 'developer@localhost',
          password: TEST_DEV_PASSWORD,
        })
      ).status,
    ).toBe(204);
  });
});
