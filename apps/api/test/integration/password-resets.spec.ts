import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ONE_TIME_CODE_TRIES } from '../../src/one-time-codes/one-time-codes.constants';
import { MAILS } from '../../src/mailer/mailer.constants';
import { UsersService } from '../../src/users/users.service';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { PASSWORD, get, newEmail, post, registered } from './own-way-in';

// A password forgotten, on the service started whole, its Mailer a fake: 202 at
// once whatever the email, a code sent after the answer to a person's email and nothing to any other —
// an email of nobody, a super admin's —; the code right setting the password, every sign-in of the
// person ended and one begun; wrong, expired or typed past its tries refused.
let app: IsolationApp;

beforeAll(async () => {
  app = await startIsolationApp();
}, 60_000);

afterAll(async () => {
  await app.close();
});

const NEW_PASSWORD = 'a new password of the resets';

const ask = (email: string) => post(app, '/api/password-resets', { email });

const use = (email: string, code: string, password = NEW_PASSWORD) =>
  post(app, '/api/password-resets/use', { email, code, password });

const wrongOf = (code: string): string => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

const resetOf = (email: string) =>
  app.db.prisma.oneTimeCode.findUnique({
    where: { purpose_email: { purpose: 'password_reset', email } },
  });

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A person registered, then a reset asked for their email: its code, the second mail they got.
const askedFor = async (email: string): Promise<{ cookie: string; code: string }> => {
  const cookie = await registered(app, email);
  await ask(email);
  return { cookie, code: await app.mails.codeFor(email, 2) };
};

describe('POST /api/password-resets', () => {
  test('Given a person’s email, when a reset is asked, then 202 with no body, and the email is sent a code', async () => {
    const email = newEmail('reset');
    await registered(app, email);

    const answer = await ask(email);

    expect(answer).toMatchObject({ status: 202, text: '', cookie: '' });
    expect((await app.mails.waitFor(email, 2)).subject).toBe(MAILS.passwordResetCode.subject);
    expect(await resetOf(email)).toMatchObject({ tries: 0 });
  });

  test('Given an email of nobody, and a super admin’s, when a reset is asked, then the same 202, and nothing is sent nor kept', async () => {
    const nobody = newEmail('nobody');
    const superAdmin = newEmail('super-admin');
    await app.db.prisma.user.create({
      data: { email: superAdmin, name: 'A super admin', platformRole: 'super_admin' },
    });

    const answers = await Promise.all([ask(nobody), ask(superAdmin)]);

    expect(answers.map(({ status, text }) => ({ status, text }))).toEqual([
      { status: 202, text: '' },
      { status: 202, text: '' },
    ]);
    await pause(200);
    expect(app.mails.to(nobody).concat(app.mails.to(superAdmin))).toEqual([]);
    expect(await app.db.prisma.oneTimeCode.count({ where: { email: superAdmin } })).toBe(0);
  });

  test('Given an email of nobody asked three times, when a fourth is asked, then 429 TOO_MANY_CODES_SENT with Retry-After: counted as any other', async () => {
    const email = newEmail('limit');
    await Promise.all([ask(email), ask(email), ask(email)]);

    const refused = await ask(email);

    expect(refused.status).toBe(429);
    expect(JSON.parse(refused.text)).toMatchObject({ code: 'TOO_MANY_CODES_SENT' });
    expect(Number(refused.retryAfter)).toBeGreaterThan(0);
  });
});

describe('POST /api/password-resets/use', () => {
  test('Given the code sent, when it is used with a new password, then 200: the password set, every sign-in of the person ended and one begun', async () => {
    const email = newEmail('use');
    const { cookie: before, code } = await askedFor(email);

    const answer = await use(email, code);

    expect(answer.status).toBe(200);
    expect((await get(app, '/api/me', before)).status).toBe(401);
    expect((await get(app, '/api/me', answer.cookie)).status).toBe(200);
    expect((await post(app, '/api/sign-in', { email, password: PASSWORD })).status).toBe(401);
    expect((await post(app, '/api/sign-in', { email, password: NEW_PASSWORD })).status).toBe(204);
    expect(await resetOf(email)).toBeNull();
  });

  test('Given a new password that is the email, when the code is used, then 400 PASSWORD_IS_EMAIL, and no try is counted', async () => {
    const email = newEmail('same');
    const { code } = await askedFor(email);

    const answer = await use(email, wrongOf(code), email);

    expect(JSON.parse(answer.text)).toMatchObject({ code: 'PASSWORD_IS_EMAIL' });
    expect((await resetOf(email))?.tries).toBe(0);
  });

  test(`Given ${ONE_TIME_CODE_TRIES} wrong codes, when the right one is used, then each is refused 400 PASSWORD_RESET_CODE_REFUSED, the last deleting the reset, and the password stays`, async () => {
    const email = newEmail('five');
    const { code } = await askedFor(email);

    for (let tries = 1; tries <= ONE_TIME_CODE_TRIES; tries += 1) {
      const wrong = await use(email, wrongOf(code));
      expect(JSON.parse(wrong.text)).toMatchObject({ code: 'PASSWORD_RESET_CODE_REFUSED' });
    }

    expect(await resetOf(email)).toBeNull();
    expect((await use(email, code)).status).toBe(400);
    expect((await post(app, '/api/sign-in', { email, password: PASSWORD })).status).toBe(204);
  });

  test('Given twenty wrong codes used at once, when the right one follows, then it is refused and the password stays: each code is counted before it is checked', async () => {
    const email = newEmail('burst');
    const { code } = await askedFor(email);

    const answers = await Promise.all(Array.from({ length: 20 }, () => use(email, wrongOf(code))));

    expect(answers.every((answer) => answer.status === 400)).toBe(true);
    expect((await use(email, code)).status).toBe(400);
    expect((await post(app, '/api/sign-in', { email, password: PASSWORD })).status).toBe(204);
  });

  test('Given a code past its 15 minutes, when it is used, then it is refused and the reset deleted', async () => {
    const email = newEmail('expired');
    const { code } = await askedFor(email);
    await app.db.prisma.oneTimeCode.updateMany({
      where: { purpose: 'password_reset', email },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect((await use(email, code)).status).toBe(400);
    expect(await resetOf(email)).toBeNull();
  });

  test('Given the right code used twice at once, when both arrive, then one sets the password and the other is refused', async () => {
    const email = newEmail('twice');
    const { code } = await askedFor(email);

    const answers = await Promise.all([use(email, code), use(email, code)]);

    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 400]);
  });

  test('Given a super admin’s email and any code, when it is used, then it is refused: their password is the platform link’s (D116)', async () => {
    const email = newEmail('super-admin-use');
    const users = app.get(UsersService);
    await app.db.prisma.user.create({
      data: {
        email,
        name: 'A super admin',
        platformRole: 'super_admin',
        passwordHash: await users.hashOf(PASSWORD),
      },
    });

    expect((await use(email, '123456')).status).toBe(400);
  });
});
