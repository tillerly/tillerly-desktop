import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';
import { createPerson } from './tenant-rows';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DAY_MS, MINUTE_MS } from '../../src/common/common.constants';
import { RATE_LIMIT_DEFAULTS } from '../../src/config/config.constants';
import type { SignInsService } from '../../src/sign-ins/sign-ins.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import { cookieRequest, migratedDatabase, signInsOver, type TestDatabase } from './database';

// Signing in with an email and a password (D115) on a migrated PostgreSQL database: the cookie that
// signs in and only its HMAC kept, the refusals alike, `TOO_MANY_ATTEMPTS` from another address on
// one email, a sign-in ended by 7 days unused or 30 days on, its use written at most once a minute,
// a sign-out ending only its own, and the ended rows deleted.
let db: TestDatabase;
let signIns: SignInsService;

const ADDRESS = '203.0.113.7';
const DEVELOPER = { email: 'developer@localhost', password: TEST_DEV_PASSWORD };

const cookieOf = (token: string) => `theme=dark; tillerly_sign_in=${token}`;

// When a sign-in was last used and when it expires, moved in time.
interface SignInAge {
  lastUsedAt?: Date;
  expiresAt?: Date;
}

// The sign-in's row, moved in time as days passing would leave it.
const age = (data: SignInAge) => db.prisma.signIn.updateMany({ data });

beforeEach(async () => {
  db = await migratedDatabase();
  signIns = signInsOver(db);
});

afterEach(async () => {
  await db.close();
});

describe('Signing in with an email and a password (D115), on a migrated PostgreSQL database', () => {
  test('Given the member of the seed, when they sign in with TILLERLY_DEV_PASSWORD, then their cookie signs in their requests, and only its HMAC is kept', async () => {
    const { token, maxAgeMs } = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);

    expect(maxAgeMs).toBe(30 * DAY_MS);
    expect(await signIns.userOf(cookieRequest(cookieOf(token)))).toEqual({
      userId: DEVELOPMENT_SEED.userId,
    });
    const rows = await db.prisma.signIn.findMany({ select: { tokenHash: true, userId: true } });
    expect(rows).toEqual([{ tokenHash: expect.any(String), userId: DEVELOPMENT_SEED.userId }]);
    expect(rows[0]?.tokenHash).not.toBe(token);
  });

  test.each([
    ['a wrong password', DEVELOPER.email, 'not the password'],
    ['an email with no user', 'nobody@example.com', TEST_DEV_PASSWORD],
  ])(
    'Given %s, when it signs in, then it is refused SIGN_IN_REFUSED, alike',
    async (_case, email, password) => {
      await expect(
        signIns.signIn({ email, password }, ADDRESS, BROWSER_SIGN_IN),
      ).rejects.toMatchObject({
        code: 'SIGN_IN_REFUSED',
        message: 'Email or password is wrong.',
      });
      expect(await db.prisma.signIn.count()).toBe(0);
    },
  );

  test('Given a user with no password yet, when they sign in with any, then they are refused SIGN_IN_REFUSED', async () => {
    await createPerson(db.prisma, { email: 'ezra@example.com', name: 'Ezra' });

    await expect(
      signIns.signIn(
        { email: 'ezra@example.com', password: 'any password at all' },
        ADDRESS,
        BROWSER_SIGN_IN,
      ),
    ).rejects.toMatchObject({ code: 'SIGN_IN_REFUSED' });
  });

  test('Given an email past the wrong passwords of the limit, when the right password is sent from another address, then it is refused TOO_MANY_ATTEMPTS', async () => {
    for (const address of Array.from(
      { length: RATE_LIMIT_DEFAULTS.authFailures },
      (_, index) => `198.51.100.${index}`,
    )) {
      await signIns
        .signIn({ email: DEVELOPER.email, password: 'not the password' }, address, BROWSER_SIGN_IN)
        .catch(() => undefined);
    }

    await expect(signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN)).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
    });
  });

  test.each([
    ['no cookie', undefined],
    ['another cookie', 'theme=dark'],
    ['a token no sign-in has', cookieOf('not-a-token')],
  ])(
    'Given %s, when a request asks who it is signed in as, then it is refused NOT_SIGNED_IN',
    async (_case, cookie) => {
      await expect(signIns.userOf(cookieRequest(cookie))).rejects.toMatchObject({
        code: 'NOT_SIGNED_IN',
      });
    },
  );

  test('Given a sign-in unused for 7 days, when its cookie comes back, then it is refused NOT_SIGNED_IN', async () => {
    const { token } = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);
    await age({ lastUsedAt: new Date(Date.now() - 7 * DAY_MS - MINUTE_MS) });

    await expect(signIns.userOf(cookieRequest(cookieOf(token)))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });

  test('Given a sign-in past its 30 days, though used a minute ago, when its cookie comes back, then it is refused NOT_SIGNED_IN', async () => {
    const { token } = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);
    await age({ expiresAt: new Date(Date.now() - MINUTE_MS) });

    await expect(signIns.userOf(cookieRequest(cookieOf(token)))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });

  test('Given a sign-in last used 6 days ago, when its cookie comes back, then it is signed in and its last use is now: the 7 days count again', async () => {
    const { token } = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);
    await age({ lastUsedAt: new Date(Date.now() - 6 * DAY_MS) });

    await signIns.userOf(cookieRequest(cookieOf(token)));

    const { lastUsedAt } = await db.prisma.signIn.findFirstOrThrow({
      select: { lastUsedAt: true },
    });
    expect(Date.now() - lastUsedAt.getTime()).toBeLessThan(MINUTE_MS);
  });

  test('Given a sign-in used seconds ago, when its cookie comes back, then its last use is not written again', async () => {
    const { token } = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);
    const before = await db.prisma.signIn.findFirstOrThrow({ select: { lastUsedAt: true } });

    await signIns.userOf(cookieRequest(cookieOf(token)));

    expect(await db.prisma.signIn.findFirstOrThrow({ select: { lastUsedAt: true } })).toEqual(
      before,
    );
  });

  test('Given two sign-ins of the member of the seed, when one signs out, then that one is ended and the other still signs in', async () => {
    const first = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);
    const second = await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);

    await signIns.signOut(cookieRequest(cookieOf(first.token)));

    await expect(signIns.userOf(cookieRequest(cookieOf(first.token)))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
    expect(await signIns.userOf(cookieRequest(cookieOf(second.token)))).toEqual({
      userId: DEVELOPMENT_SEED.userId,
    });
  });

  test('Given a sign-out with no sign-in in its cookie, when it runs, then it ends nothing', async () => {
    await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);

    await signIns.signOut(cookieRequest(undefined));

    expect(await db.prisma.signIn.count()).toBe(1);
  });

  test("Given a sign-in that ended, when the person signs in again, then the ended one's row goes", async () => {
    await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);
    await age({ expiresAt: new Date(Date.now() - MINUTE_MS) });

    await signIns.signIn(DEVELOPER, ADDRESS, BROWSER_SIGN_IN);

    expect(await db.prisma.signIn.count()).toBe(1);
  });
});
