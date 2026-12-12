import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DAY_MS, MINUTE_MS } from '../../src/common/common.constants';
import type { PasswordLinksService } from '../../src/password-links/password-links.service';
import type { SignInsService } from '../../src/sign-ins/sign-ins.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import {
  addMember,
  developerMember,
  migratedDatabase,
  passwordLinksOver,
  signInsOver,
  tenancyOver,
  type TestDatabase,
  cookieRequest,
} from './database';

// The password links (D115) on a migrated PostgreSQL database: made by an organization admin, kept
// as an HMAC, one per person, used once — two uses at once set one password —, ending every earlier
// sign-in, open 24 hours, refused for oneself, a deactivated member or a member of another
// organization; and Change password, which keeps the browser that changed it signed in, ends the
// others, and refuses a wrong current password (`CURRENT_PASSWORD_WRONG`) or the email.
let db: TestDatabase;
let links: PasswordLinksService;
let signIns: SignInsService;
let graceId: string;

const ADDRESS = '203.0.113.7';
const GRACE = 'grace@example.com';
const NEW_PASSWORD = 'a long new password';

const tokenOf = (url: string) => url.slice(url.indexOf('#') + 1);
const cookieOf = (token: string) => cookieRequest(`tillerly_sign_in=${token}`);

beforeEach(async () => {
  db = await migratedDatabase();
  signIns = signInsOver(db);
  links = passwordLinksOver(db, tenancyOver(db.prisma, db.transactions).members, signIns);
  graceId = await addMember(db.prisma, 'grace');
});

afterEach(async () => {
  await db.close();
});

describe('Password links (D115), on a migrated PostgreSQL database', () => {
  test("Given an organization admin, when they make a member's link, then its URL opens the password page with the token after the #, it reads the member's email, and only its HMAC is kept", async () => {
    const { url } = await links.issueForMember(developerMember, graceId);

    expect(url).toBe(`${db.config.dashboardUrl}/password#${tokenOf(url)}`);
    expect(tokenOf(url)).toMatch(/^[\w-]{43}$/);
    expect(await links.lookup({ token: tokenOf(url) })).toEqual({ email: GRACE });
    const rows = await db.prisma.passwordLink.findMany({ select: { tokenHash: true } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).not.toBe(tokenOf(url));
  });

  test('Given a link made, when another is made for the same person, then the first no longer opens and one row is left', async () => {
    const first = await links.issueForMember(developerMember, graceId);
    const second = await links.issueForMember(developerMember, graceId);

    await expect(links.lookup({ token: tokenOf(first.url) })).rejects.toMatchObject({
      code: 'PASSWORD_LINK_NOT_OPEN',
    });
    expect(await links.lookup({ token: tokenOf(second.url) })).toEqual({ email: GRACE });
    expect(await db.prisma.passwordLink.count()).toBe(1);
  });

  test('Given a link, when it is used, then the password signs in, every earlier sign-in of the person is ended, a new one begins, and the link is used up', async () => {
    const { userId } = await db.prisma.member.findUniqueOrThrow({
      where: { id: graceId },
      select: { userId: true },
    });
    const earlier = await signIns.begin(userId, BROWSER_SIGN_IN);
    const { url } = await links.issueForMember(developerMember, graceId);

    const signIn = await links.use(
      { token: tokenOf(url), password: NEW_PASSWORD },
      BROWSER_SIGN_IN,
    );

    await expect(signIns.userOf(cookieOf(earlier.token))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
    expect(await signIns.userOf(cookieOf(signIn.token))).toEqual({ userId });
    expect(
      (await signIns.signIn({ email: GRACE, password: NEW_PASSWORD }, ADDRESS, BROWSER_SIGN_IN))
        .token,
    ).toEqual(expect.any(String));
    await expect(
      links.use({ token: tokenOf(url), password: 'another long password' }, BROWSER_SIGN_IN),
    ).rejects.toMatchObject({ code: 'PASSWORD_LINK_NOT_OPEN' });
    expect(await db.prisma.passwordLink.count()).toBe(0);
  });

  test('Given one link used twice at once, when both uses run, then one sets the password and the other is refused PASSWORD_LINK_NOT_OPEN', async () => {
    const { url } = await links.issueForMember(developerMember, graceId);

    const results = await Promise.allSettled([
      links.use({ token: tokenOf(url), password: 'the first long password' }, BROWSER_SIGN_IN),
      links.use({ token: tokenOf(url), password: 'the second long password' }, BROWSER_SIGN_IN),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'PASSWORD_LINK_NOT_OPEN' },
    });
  });

  test('Given a link past its 24 hours, when it is read or used, then it is refused PASSWORD_LINK_NOT_OPEN', async () => {
    const { url } = await links.issueForMember(developerMember, graceId);
    await db.prisma.passwordLink.updateMany({
      data: { expiresAt: new Date(Date.now() - MINUTE_MS) },
    });

    await expect(links.lookup({ token: tokenOf(url) })).rejects.toMatchObject({
      code: 'PASSWORD_LINK_NOT_OPEN',
    });
    await expect(
      links.use({ token: tokenOf(url), password: NEW_PASSWORD }, BROWSER_SIGN_IN),
    ).rejects.toMatchObject({
      code: 'PASSWORD_LINK_NOT_OPEN',
    });
  });

  test('Given a link made now, when its row is read, then it ends 24 hours on', async () => {
    const before = Date.now();
    await links.issueForMember(developerMember, graceId);

    const { expiresAt } = await db.prisma.passwordLink.findFirstOrThrow({
      select: { expiresAt: true },
    });
    expect(expiresAt.getTime() - before).toBeGreaterThanOrEqual(DAY_MS);
    expect(expiresAt.getTime() - before).toBeLessThan(DAY_MS + MINUTE_MS);
  });

  test('Given a link, when the password chosen is the email, then it is refused PASSWORD_IS_EMAIL and the link stays open', async () => {
    const { url } = await links.issueForMember(developerMember, graceId);

    await expect(
      links.use({ token: tokenOf(url), password: GRACE }, BROWSER_SIGN_IN),
    ).rejects.toMatchObject({
      code: 'PASSWORD_IS_EMAIL',
    });
    expect(await links.lookup({ token: tokenOf(url) })).toEqual({ email: GRACE });
  });

  test('Given an organization admin, when they ask a link for themselves, a deactivated member or a member of no organization of theirs, then each is refused and none is made', async () => {
    await expect(
      links.issueForMember(developerMember, DEVELOPMENT_SEED.memberId),
    ).rejects.toMatchObject({ code: 'PASSWORD_LINK_FOR_YOURSELF' });
    await db.prisma.member.update({
      where: { id: graceId },
      data: { removedAt: new Date() },
    });
    await expect(links.issueForMember(developerMember, graceId)).rejects.toMatchObject({
      code: 'PASSWORD_LINK_FOR_DEACTIVATED',
    });
    await expect(
      links.issueForMember({ ...developerMember, tenantId: 'another-organization' }, graceId),
    ).rejects.toMatchObject({ code: 'MEMBER_NOT_FOUND' });
    expect(await db.prisma.passwordLink.count()).toBe(0);
  });

  test('Given another admin of the organization, when an admin asks their link, then it is made', async () => {
    await db.prisma.member.update({ where: { id: graceId }, data: { role: 'admin' } });

    expect((await links.issueForMember(developerMember, graceId)).url).toContain('/password#');
  });
});

describe('Changing a password signed in, on a migrated PostgreSQL database', () => {
  const DEVELOPER = 'developer@localhost';

  test('Given the member signed in twice, when they change their password from one browser, then that one stays signed in, the other is ended, and the new password signs in', async () => {
    const kept = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);
    const other = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);

    await signIns.changePassword(
      { userId: DEVELOPMENT_SEED.userId },
      cookieOf(kept.token),
      { current: TEST_DEV_PASSWORD, password: NEW_PASSWORD },
      ADDRESS,
    );

    expect(await signIns.userOf(cookieOf(kept.token))).toEqual({ userId: DEVELOPMENT_SEED.userId });
    await expect(signIns.userOf(cookieOf(other.token))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
    await expect(
      signIns.signIn({ email: DEVELOPER, password: NEW_PASSWORD }, ADDRESS, BROWSER_SIGN_IN),
    ).resolves.toMatchObject({ token: expect.any(String) });
  });

  test('Given a wrong current password, when the member changes theirs, then it is refused CURRENT_PASSWORD_WRONG and nothing changes', async () => {
    const kept = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);
    const other = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);

    await expect(
      signIns.changePassword(
        { userId: DEVELOPMENT_SEED.userId },
        cookieOf(kept.token),
        { current: 'not the password', password: NEW_PASSWORD },
        ADDRESS,
      ),
    ).rejects.toMatchObject({ code: 'CURRENT_PASSWORD_WRONG' });
    expect(await signIns.userOf(cookieOf(other.token))).toEqual({
      userId: DEVELOPMENT_SEED.userId,
    });
    await expect(
      signIns.signIn({ email: DEVELOPER, password: NEW_PASSWORD }, ADDRESS, BROWSER_SIGN_IN),
    ).rejects.toMatchObject({ code: 'SIGN_IN_REFUSED' });
  });

  test('Given a new password that is the email, when the member changes theirs, then it is refused PASSWORD_IS_EMAIL', async () => {
    const kept = await signIns.begin(DEVELOPMENT_SEED.userId, BROWSER_SIGN_IN);

    await expect(
      signIns.changePassword(
        { userId: DEVELOPMENT_SEED.userId },
        cookieOf(kept.token),
        { current: TEST_DEV_PASSWORD, password: DEVELOPER },
        ADDRESS,
      ),
    ).rejects.toMatchObject({ code: 'PASSWORD_IS_EMAIL' });
  });
});
