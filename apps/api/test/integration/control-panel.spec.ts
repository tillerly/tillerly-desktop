import { IdentityRequestUtils } from '../../src/common/utils/identity-request.utils';
import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';
import type { ExecutionContext } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { HOUR_MS, MINUTE_MS } from '../../src/common/common.constants';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { PlatformAccessGuard } from '../../src/platform/platform-access.guard';
import { PlatformTokenGuard } from '../../src/platform/platform-token.guard';
import { SuperAdminSignInGuard } from '../../src/platform/super-admin-sign-in.guard';
import { PlatformCallerUtils } from '../../src/platform/utils/platform-caller.utils';
import { PlatformTokenUtils } from '../../src/platform/utils/platform-token.utils';
import { AuthFailuresService } from '../../src/rate-limit/auth-failures.service';
import { ClientAddressUtils } from '../../src/rate-limit/utils/client-address.utils';
import { FailureWindowUtils } from '../../src/rate-limit/utils/failure-window.utils';
import type { SignInsService } from '../../src/sign-ins/sign-ins.service';
import { PasswordIdentity } from '../../src/tenancy/password-identity.adapter';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { UsersService } from '../../src/users/users.service';
import { TEST_PLATFORM_TOKEN, testSecretTokens } from '../common/test-config';
import {
  migratedDatabase,
  signInsOver,
  tenancyOver,
  usersOver,
  type TestDatabase,
  cookieRequest,
} from './database';

// The control panel's API (D116) on a migrated PostgreSQL database: `PlatformAccessGuard` passing a
// super admin's sign-in and the platform's token, refusing a member's cookie (`NOT_A_SUPER_ADMIN`),
// no cookie (`NOT_SIGNED_IN`) and another bearer (`PLATFORM_TOKEN_REQUIRED`); a super admin's
// sign-in of 8 hours at most, ended after 30 minutes unused; their email's stricter count of wrong
// passwords, 5 from many addresses; and a super admin never a member, held by PostgreSQL.
let db: TestDatabase;
let signIns: SignInsService;
let users: UsersService;
let rootId: string;

const ADDRESS = '203.0.113.7';
const ROOT = { email: 'root@acme.example', password: 'the root password' };

const cookieOf = (token: string) => `tillerly_sign_in=${token}`;

// A request as the guard reads it: its headers, through Nest's context.
const contextOf = (headers: Record<string, string | undefined>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ headers, socket: {} }) }),
  }) as unknown as ExecutionContext;

const guardOver = (): PlatformAccessGuard => {
  const bearer = new BearerUtils();
  return new PlatformAccessGuard(
    new PlatformTokenGuard(
      db.config,
      new PlatformTokenUtils(testSecretTokens()),
      bearer,
      new AuthFailuresService(db.config, new FailureWindowUtils()),
      new ClientAddressUtils(),
    ),
    new SuperAdminSignInGuard(new PasswordIdentity(signIns), users, new IdentityRequestUtils()),
    new PlatformCallerUtils(bearer),
  );
};

beforeEach(async () => {
  db = await migratedDatabase();
  signIns = signInsOver(db);
  users = usersOver(db.prisma, db.transactions);
  const root = await users.createSuperAdmin({ email: ROOT.email, name: 'Root' });
  rootId = root?.id ?? '';
  await users.setPasswordHash(rootId, await users.hashOf(ROOT.password));
});

afterEach(async () => {
  await db.close();
});

describe('The control panel, reached by a super admin (D116)', () => {
  test('Given a super admin signed in, when their cookie calls a platform route, then it passes', async () => {
    const { token } = await signIns.signIn(ROOT, ADDRESS, BROWSER_SIGN_IN);

    await expect(guardOver().canActivate(contextOf({ cookie: cookieOf(token) }))).resolves.toBe(
      true,
    );
  });

  test('Given a member signed in, when their cookie calls a platform route, then it is refused NOT_A_SUPER_ADMIN; with no cookie, NOT_SIGNED_IN', async () => {
    const { token } = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);

    await expect(
      guardOver().canActivate(contextOf({ cookie: cookieOf(token) })),
    ).rejects.toMatchObject({ code: 'NOT_A_SUPER_ADMIN' });
    await expect(guardOver().canActivate(contextOf({}))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });

  test("Given a bearer, when it calls a platform route, then the platform's token passes and another is refused PLATFORM_TOKEN_REQUIRED, whatever cookie comes with it", async () => {
    const { token } = await signIns.signIn(ROOT, ADDRESS, BROWSER_SIGN_IN);

    await expect(
      guardOver().canActivate(contextOf({ authorization: `Bearer ${TEST_PLATFORM_TOKEN}` })),
    ).resolves.toBe(true);
    await expect(
      guardOver().canActivate(
        contextOf({ authorization: 'Bearer not-the-token', cookie: cookieOf(token) }),
      ),
    ).rejects.toMatchObject({ code: 'PLATFORM_TOKEN_REQUIRED' });
  });
});

describe("A super admin's sign-in", () => {
  test('Given a super admin, when they sign in, then it lasts 8 hours at most, and ends after 30 minutes unused; a person’s, unused as long, still runs', async () => {
    const root = await signIns.signIn(ROOT, ADDRESS, BROWSER_SIGN_IN);
    const developer = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);

    expect(root.maxAgeMs).toBe(8 * HOUR_MS);
    const { expiresAt } = await db.prisma.signIn.findFirstOrThrow({
      where: { userId: rootId },
      select: { expiresAt: true },
    });
    expect(expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(8 * HOUR_MS);
    await db.prisma.signIn.updateMany({
      data: { lastUsedAt: new Date(Date.now() - 31 * MINUTE_MS) },
    });

    await expect(signIns.userOf(cookieRequest(cookieOf(root.token)))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
    expect(await signIns.userOf(cookieRequest(cookieOf(developer.token)))).toEqual({
      userId: DEVELOPMENT_SEED.userId,
    });
  });

  test("Given 5 wrong passwords of a super admin's email from many addresses, when the right one is sent, then it is refused TOO_MANY_ATTEMPTS; a person's email is not, at 5", async () => {
    for (const index of Array.from({ length: 5 }, (_, at) => at)) {
      await signIns
        .signIn(
          { email: ROOT.email, password: 'not the password' },
          `198.51.100.${index}`,
          BROWSER_SIGN_IN,
        )
        .catch(() => undefined);
      await signIns
        .signIn(
          { email: 'developer@localhost', password: 'not the password' },
          `192.0.2.${index}`,
          BROWSER_SIGN_IN,
        )
        .catch(() => undefined);
    }

    await expect(signIns.signIn(ROOT, ADDRESS, BROWSER_SIGN_IN)).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
    });
    await expect(
      signIns.signIn(
        { email: 'developer@localhost', password: db.config.devPassword },
        ADDRESS,
        BROWSER_SIGN_IN,
      ),
    ).resolves.toMatchObject({ token: expect.any(String) });
  });
});

describe('A super admin is never a member, held by PostgreSQL', () => {
  test('Given a super admin, when they are admitted into an organization, then it is refused SUPER_ADMIN_NOT_A_MEMBER and no member is written', async () => {
    const { members } = tenancyOver(db.prisma, db.transactions);

    await expect(
      db.transactions.run(() =>
        members.admit({
          tenantId: DEVELOPMENT_SEED.organizationId,
          userId: rootId,
          role: 'member',
        }),
      ),
    ).rejects.toMatchObject({ code: 'SUPER_ADMIN_NOT_A_MEMBER' });
    expect(await db.prisma.member.count({ where: { userId: rootId } })).toBe(0);
  });

  test('Given a member, when they are given the platform role, then PostgreSQL refuses it', async () => {
    await expect(
      db.prisma.user.update({
        where: { id: DEVELOPMENT_SEED.userId },
        data: { platformRole: 'super_admin' },
      }),
    ).rejects.toThrow(/SUPER_ADMIN_NOT_A_MEMBER/);
  });
});
