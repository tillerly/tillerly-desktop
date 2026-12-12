import type { SignInBody } from '../../src/sign-ins/sign-ins.types';
import { DAY_MS } from '../../src/common/common.constants';
import 'reflect-metadata';
import { Module, type INestApplication } from '@nestjs/common';
import { APP_FILTER, NestFactory } from '@nestjs/core';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DomainExceptionFilter } from '../../src/common/filters/domain-exception.filter';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { APP_CONFIG } from '../../src/config/app-config';
import { ClientAddressUtils } from '../../src/rate-limit/utils/client-address.utils';
import { SignInsController } from '../../src/sign-ins/sign-ins.controller';
import { SignInsService } from '../../src/sign-ins/sign-ins.service';
import { SignInCookieUtils } from '../../src/sign-ins/utils/sign-in-cookie.utils';
import { SignInAnswerUtils } from '../../src/sign-ins/utils/sign-in-answer.utils';
import { IdentityRequestUtils } from '../../src/common/utils/identity-request.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import {
  bearerRequest,
  cookieRequest,
  migratedDatabase,
  signInsOver,
  usersOver,
  type TestDatabase,
} from './database';

// `POST` and `DELETE /api/sign-in` over HTTP, in a Nest app with the exception filter alone (D115):
// the `Set-Cookie` and its attributes (`HttpOnly`, `SameSite=Strict`), a `401` with no cookie, a
// `400` never echoing the password, a sign-out clearing it; and from Tillerly Desktop (D175): the
// token in `Tillerly-Sign-In-Token` and no cookie, a browser's token refused as a bearer, 90 days
// at most, a super admin refused `DESKTOP_SIGN_IN_REFUSED`, the sign-out ending the bearer.
let db: TestDatabase;
let signIns: SignInsService;
let app: INestApplication;
let base: string;

// The sign-in's routes over HTTP, on a real database: what the browser is answered — the cookie and
// its attributes, the refusal — which a call of the service does not show (D115).
beforeAll(async () => {
  db = await migratedDatabase();
  signIns = signInsOver(db);

  @Module({
    controllers: [SignInsController],
    providers: [
      { provide: SignInsService, useValue: signIns },
      { provide: APP_CONFIG, useValue: db.config },
      ClientAddressUtils,
      {
        provide: SignInAnswerUtils,
        useValue: new SignInAnswerUtils(new SignInCookieUtils(new OptionalUtils())),
      },
      IdentityRequestUtils,
      { provide: APP_FILTER, useValue: new DomainExceptionFilter(new ErrorUtils()) },
    ],
  })
  class SignInsProbeModule {}

  app = await NestFactory.create(SignInsProbeModule, { logger: false, abortOnError: false });
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
}, 60_000);

afterAll(async () => {
  await app.close();
  await db.close();
});

const signIn = (body: object) =>
  fetch(`${base}/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

// What Tillerly Desktop's main process sends to begin a sign-in: its client and its machine.
const DESKTOP: BeginHeaders = {
  'Tillerly-Client': 'desktop/1.4.0',
  'Tillerly-Device-Name': 'MacBook of Ada',
};

// The headers Tillerly Desktop begins a sign-in with, by the protocol's names.
type BeginHeaders = Partial<Record<'Tillerly-Client' | 'Tillerly-Device-Name', string>>;

const signInFrom = (headers: BeginHeaders, body: SignInBody) => {
  const sent = new Headers(headers);
  sent.set('Content-Type', 'application/json');
  return fetch(`${base}/sign-in`, { method: 'POST', headers: sent, body: JSON.stringify(body) });
};

const DEVELOPER = { email: 'developer@localhost', password: TEST_DEV_PASSWORD };

describe('POST and DELETE /api/sign-in over HTTP (D115)', () => {
  test("Given the member's email and password, when they sign in, then 204 sets an HttpOnly, SameSite=Strict cookie whose token signs them in, and no body carries it", async () => {
    const response = await signIn({ email: 'Developer@Localhost ', password: TEST_DEV_PASSWORD });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(
      /^tillerly_sign_in=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=2592000$/,
    );
    expect(await signIns.userOf(cookieRequest(cookie.split(';')[0]))).toEqual({
      userId: DEVELOPMENT_SEED.userId,
    });
  });

  test('Given a wrong password, when it signs in, then 401 SIGN_IN_REFUSED, and no cookie', async () => {
    const response = await signIn({ email: 'developer@localhost', password: 'not the password' });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      code: 'SIGN_IN_REFUSED',
      message: 'Email or password is wrong.',
    });
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  test('Given a body that is no sign-in, when it is sent, then 400 REQUEST_REJECTED, never echoing the password', async () => {
    const response = await signIn({ email: 'not an email', password: 'my secret password' });

    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain('my secret password');
  });

  test('Given a sign-in, when it signs out, then 204 clears the cookie, and the sign-in no longer signs anyone in', async () => {
    const cookie = (
      (await signIn({ email: 'developer@localhost', password: TEST_DEV_PASSWORD })).headers.get(
        'set-cookie',
      ) ?? ''
    ).split(';')[0];

    const response = await fetch(`${base}/sign-in`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBe(
      'tillerly_sign_in=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
    );
    await expect(signIns.userOf(cookieRequest(cookie))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });
});

describe('POST and DELETE /api/sign-in from Tillerly Desktop (D175)', () => {
  test('Given the main process, when it signs in with its client and its machine, then 204 answers the token in Tillerly-Sign-In-Token, kept by no cache, with no cookie: a bearer of it signs the member in, the cookie never', async () => {
    const response = await signInFrom(DESKTOP, DEVELOPER);

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
    const token = response.headers.get('tillerly-sign-in-token') ?? '';
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(await signIns.userOf(bearerRequest(token))).toEqual({
      userId: DEVELOPMENT_SEED.userId,
    });
    await expect(signIns.userOf(cookieRequest(`tillerly_sign_in=${token}`))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
    expect(
      await db.prisma.signIn.findMany({ where: { kind: 'desktop' }, select: { deviceName: true } }),
    ).toContainEqual({ deviceName: 'MacBook of Ada' });
  });

  test("Given a browser's sign-in, when its token is sent as a bearer, then it signs nobody in: one kind, one way", async () => {
    const cookie = ((await signIn(DEVELOPER)).headers.get('set-cookie') ?? '').split(';')[0] ?? '';

    await expect(signIns.userOf(bearerRequest(cookie.split('=')[1] ?? ''))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });

  test('Given a desktop sign-in, when it is written, then it ends 90 days after it began at most', async () => {
    const token = (await signInFrom(DESKTOP, DEVELOPER)).headers.get('tillerly-sign-in-token');
    const row = await db.prisma.signIn.findFirstOrThrow({
      where: { kind: 'desktop' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, expiresAt: true },
    });

    expect(token).not.toBeNull();
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(90 * DAY_MS);
  });

  test.each([
    [
      'a Tillerly-Client of another shape',
      { 'Tillerly-Client': 'browser/1', 'Tillerly-Device-Name': 'x' },
    ],
    ['no machine named', { 'Tillerly-Client': 'desktop/1.4.0' }],
    ['an empty machine name', { 'Tillerly-Client': 'desktop/1.4.0', 'Tillerly-Device-Name': '  ' }],
  ])(
    'Given %s, when it signs in, then 400 REQUEST_REJECTED, and no token',
    async (_case, headers) => {
      const response = await signInFrom(headers, DEVELOPER);

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: 'REQUEST_REJECTED' });
      expect(response.headers.get('tillerly-sign-in-token')).toBeNull();
    },
  );

  test("Given a super admin, when they sign in from Tillerly Desktop with the right password, then 403 DESKTOP_SIGN_IN_REFUSED and no sign-in: the control panel is the browser's", async () => {
    const users = usersOver(db.prisma, db.transactions);
    const root = await users.createSuperAdmin({ email: 'root@acme.example', name: 'Root' });
    await users.setPasswordHash(root?.id ?? '', await users.hashOf('the root password'));

    const response = await signInFrom(DESKTOP, {
      email: 'root@acme.example',
      password: 'the root password',
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'DESKTOP_SIGN_IN_REFUSED' });
    expect(response.headers.get('tillerly-sign-in-token')).toBeNull();
    expect(await db.prisma.signIn.count({ where: { userId: root?.id ?? '' } })).toBe(0);
  });

  test('Given a desktop sign-in, when it signs out with its bearer, then 204 clears no cookie, and the bearer no longer signs anyone in', async () => {
    const token =
      (await signInFrom(DESKTOP, DEVELOPER)).headers.get('tillerly-sign-in-token') ?? '';

    const response = await fetch(`${base}/sign-in`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBeNull();
    await expect(signIns.userOf(bearerRequest(token))).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });
});
