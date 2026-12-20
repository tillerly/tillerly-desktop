import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ONE_TIME_CODE_TRIES } from '../../src/one-time-codes/one-time-codes.constants';
import { MAILS } from '../../src/mailer/mailer.constants';
import { verifiedRegistrationViewSchema } from '../../src/registrations/registrations.validators';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { PASSWORD, bodyOf, meOf, newEmail, post, registered } from './own-way-in';

// A person registers (D174), on the service started whole over a
// migrated PostgreSQL database, its Mailer a fake that keeps the mails: 202 at once whatever the email,
// the code sent after the answer, the code right making the user, their own tenant and a sign-in; a
// code wrong, expired, replaced or typed past its tries refused; too many sends refused 429.
let app: IsolationApp;

beforeAll(async () => {
  app = await startIsolationApp();
}, 60_000);

afterAll(async () => {
  await app.close();
});

const register = (email: string, password = PASSWORD) =>
  post(app, '/api/registrations', { email, name: 'Ada', password });

const verify = (email: string, code: string, password = PASSWORD) =>
  post(app, '/api/registrations/verify', { email, code, password });

// A code of six digits that is not the one given.
const wrongOf = (code: string): string => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

const registrationOf = (email: string) =>
  app.db.prisma.oneTimeCode.findUnique({
    where: { purpose_email: { purpose: 'registration', email } },
  });

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('POST /api/registrations', () => {
  test('Given an email of nobody, when a person registers, then 202 with no body, and the email is sent a code of six digits whose HMAC alone is kept', async () => {
    const email = newEmail('ada');

    const answer = await register(email.toUpperCase());

    expect(answer).toMatchObject({ status: 202, text: '', cookie: '' });
    const mail = await app.mails.waitFor(email);
    expect(mail.subject).toBe(MAILS.registrationCode.subject);
    const code = await app.mails.codeFor(email);
    const row = await registrationOf(email);
    expect(row).toMatchObject({ email, name: 'Ada', tries: 0 });
    expect(row?.codeHash).not.toContain(code);
    expect(row?.passwordHash).not.toContain(PASSWORD);
    expect(await app.db.prisma.user.count({ where: { email } })).toBe(0);
  });

  test('Given an email that has an account, when a person registers with it, then the same 202 with no body, and the email is told it has an account, with no code and no registration', async () => {
    const email = newEmail('has-account');
    await registered(app, email);

    const answer = await register(email);

    expect(answer).toMatchObject({ status: 202, text: '', cookie: '' });
    const mail = await app.mails.waitFor(email, 2);
    expect(mail).toEqual({
      to: email,
      subject: MAILS.accountExists.subject,
      text: MAILS.accountExists.text,
    });
    expect(await registrationOf(email)).toBeNull();
  });

  test('Given a password that is the email, when a person registers, then 400 PASSWORD_IS_EMAIL before anything is sent', async () => {
    const email = newEmail('same');

    const answer = await register(email, email);

    expect(answer.status).toBe(400);
    expect(JSON.parse(answer.text)).toMatchObject({ code: 'PASSWORD_IS_EMAIL' });
    await pause(200);
    expect(app.mails.to(email)).toEqual([]);
  });

  test('Given the SMTP server refusing, when a person registers, then still 202: the failure is the log’s, and the person asks again', async () => {
    const email = newEmail('refused');
    app.mails.refuse(true);

    const answer = await register(email);
    await pause(200);
    app.mails.refuse(false);

    expect(answer).toMatchObject({ status: 202, text: '' });
    expect(app.mails.to(email)).toEqual([]);
  });

  test.each([
    ['an email of nobody', async () => newEmail('limit')],
    [
      'an email that has an account',
      async () => {
        const email = newEmail('limit-account');
        await registered(app, email);
        return email;
      },
    ],
  ])(
    'Given %s sent three codes, when a fourth is asked, then 429 TOO_MANY_CODES_SENT with Retry-After, and nothing is sent',
    async (_kind, emailOf) => {
      const email = await emailOf();
      const before = app.mails.to(email).length;
      const sends = await Promise.all(Array.from({ length: 3 - before }, () => register(email)));
      await app.mails.waitFor(email, 3);

      const refused = await register(email);

      expect(sends.map((answer) => answer.status)).toEqual(sends.map(() => 202));
      expect(refused.status).toBe(429);
      expect(JSON.parse(refused.text)).toMatchObject({ code: 'TOO_MANY_CODES_SENT' });
      expect(Number(refused.retryAfter)).toBeGreaterThan(0);
      expect(Number(refused.retryAfter)).toBeLessThanOrEqual(15 * 60);
      await pause(200);
      expect(app.mails.to(email)).toHaveLength(3);
    },
  );
});

describe('POST /api/registrations/verify', () => {
  test('Given the code sent, when it is typed, then 200 with the person’s own tenant and the sign-in’s cookie: the user, their personal tenant and its connectors made, the registration gone', async () => {
    const email = newEmail('verify');
    await register(email);

    const answer = await verify(email, await app.mails.codeFor(email));

    expect(answer.status).toBe(200);
    const { tenantId } = bodyOf(verifiedRegistrationViewSchema, answer);
    const me = await meOf(app, answer.cookie);
    expect(me.user.email).toBe(email);
    expect(me.member).toBeNull();
    expect(me.tenants).toEqual([
      { id: tenantId, memberId: expect.any(String), kind: 'personal', name: null, role: null },
    ]);
    // Online, given by the registration (D185).
    expect(me.entitlements).toEqual(['online']);
    expect(await registrationOf(email)).toBeNull();
    expect(await app.db.prisma.connector.count({ where: { tenantId } })).toBeGreaterThan(0);
    expect((await post(app, '/api/sign-in', { email, password: PASSWORD })).status).toBe(204);
  });

  test('Given a code typed wrong, when the right one follows, then the wrong one is refused 400 REGISTRATION_CODE_REFUSED and counted, and the right one still makes the account', async () => {
    const email = newEmail('wrong-once');
    await register(email);
    const code = await app.mails.codeFor(email);

    const wrong = await verify(email, wrongOf(code));

    expect(wrong.status).toBe(400);
    expect(JSON.parse(wrong.text)).toMatchObject({ code: 'REGISTRATION_CODE_REFUSED' });
    expect((await registrationOf(email))?.tries).toBe(1);
    expect((await verify(email, code)).status).toBe(200);
  });

  test('Given the right code with another password than the one registered, when it is typed, then it is refused as a wrong code and counted, and the right password with it still makes the account', async () => {
    const email = newEmail('other-password');
    await register(email);
    const code = await app.mails.codeFor(email);

    const refused = await verify(email, code, 'another password altogether');

    expect(refused.status).toBe(400);
    expect(JSON.parse(refused.text)).toMatchObject({ code: 'REGISTRATION_CODE_REFUSED' });
    expect((await registrationOf(email))?.tries).toBe(1);
    expect((await verify(email, code)).status).toBe(200);
  });

  test('Given someone registering the email again with their own password, when the code it sent is typed with that password, then the account is theirs only if the password is the one registered last: the first password no longer verifies', async () => {
    const email = newEmail('taken-over');
    await register(email);
    // Each registration's work runs after its 202: the first one's mail is awaited before the
    // second is asked, or the two may finish in either order and the first password be the last one.
    await app.mails.codeFor(email);
    await register(email, 'the second password registered');
    const code = await app.mails.codeFor(email, 2);

    expect((await verify(email, code)).status).toBe(400);
    expect((await verify(email, code, 'the second password registered')).status).toBe(200);
  });

  test(`Given ${ONE_TIME_CODE_TRIES} wrong codes, when the right one is typed, then it is refused: the last wrong one deleted the registration`, async () => {
    const email = newEmail('five');
    await register(email);
    const code = await app.mails.codeFor(email);

    for (let tries = 1; tries <= ONE_TIME_CODE_TRIES; tries += 1) {
      expect((await verify(email, wrongOf(code))).status).toBe(400);
    }

    expect(await registrationOf(email)).toBeNull();
    expect((await verify(email, code)).status).toBe(400);
  });

  test('Given twenty wrong codes typed at once, when the right one follows, then it is refused: each code is counted before it is checked, so no more than five were', async () => {
    const email = newEmail('burst');
    await register(email);
    const code = await app.mails.codeFor(email);

    const answers = await Promise.all(
      Array.from({ length: 20 }, () => verify(email, wrongOf(code))),
    );

    expect(answers.every((answer) => answer.status === 400)).toBe(true);
    expect((await verify(email, code)).status).toBe(400);
    expect(await app.db.prisma.user.count({ where: { email } })).toBe(0);
  });

  test('Given a code past its 15 minutes, when it is typed, then it is refused and its registration deleted', async () => {
    const email = newEmail('expired');
    await register(email);
    const code = await app.mails.codeFor(email);
    await app.db.prisma.oneTimeCode.update({
      where: { purpose_email: { purpose: 'registration', email } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect((await verify(email, code)).status).toBe(400);
    expect(await registrationOf(email)).toBeNull();
  });

  test('Given a second registration of the email, when the first code is typed, then it is refused and the second works: a new one replaces it', async () => {
    const email = newEmail('replaced');
    await register(email);
    const first = await app.mails.codeFor(email);
    await register(email);
    const second = await app.mails.codeFor(email, 2);

    expect((await verify(email, first)).status).toBe(first === second ? 200 : 400);
    expect((await verify(email, second)).status).toBe(first === second ? 400 : 200);
  });

  test('Given the right code typed twice at once, when both arrive, then one makes the account and the other is refused: one user', async () => {
    const email = newEmail('twice');
    await register(email);
    const code = await app.mails.codeFor(email);

    const answers = await Promise.all([verify(email, code), verify(email, code)]);

    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 400]);
    expect(await app.db.prisma.user.count({ where: { email } })).toBe(1);
  });
});
