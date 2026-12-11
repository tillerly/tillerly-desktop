import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DESKTOP_HEADERS } from '@tillerly/runner/protocol/desktop/desktop.constants';
import { meViewSchema } from '../../src/members/members.validators';
import { LocalPersonUtils } from '../../src/sign-ins/local/utils/local-person.utils';
import { tenantSettingsViewSchema } from '../../src/tenant-settings/tenant-settings.validators';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';

// The sign-in with no password on a person's machine (D185) and the phase 2 there, on the
// service started whole as the API of a person's machine (a local secret, Tillerly Desktop's own
// dashboard, no origin admitted), and as a hosted API: what Tillerly Desktop's main process is
// answered, and what the person can and cannot reach.

const LOCAL_SECRET = 'the local secret of this machine, in the keychain';

// What Tillerly Desktop's main process sends: its client and its machine — and no Origin, which
// no page of the application sends through it.
const DESKTOP = {
  [DESKTOP_HEADERS.client]: 'desktop/1.4.0',
  [DESKTOP_HEADERS.deviceName]: 'MacBook of Ada',
} as const;

// A token the main process holds: as a bearer, beside its client's headers.
const bearing = (token: string): Record<string, string> => ({
  [DESKTOP_HEADERS.client]: DESKTOP[DESKTOP_HEADERS.client],
  Authorization: `Bearer ${token}`,
});

// A call of the main process: its path, its method, its JSON body, its headers.
const call = (
  app: IsolationApp,
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: object,
) =>
  fetch(`${app.base}${path}`, {
    method,
    headers: new Headers(
      Object.entries(headers).concat(
        body === undefined ? [] : [['Content-Type', 'application/json']],
      ),
    ),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const signInLocally = (
  app: IsolationApp,
  secret: string,
  headers: Record<string, string> = DESKTOP,
) => call(app, 'POST', '/api/sign-ins/local', headers, { secret });

// The token of a local sign-in, from its header (D175).
const tokenOf = (response: Response): string =>
  response.headers.get(DESKTOP_HEADERS.signInToken) ?? '';

// The person this test process runs as, as the API names them.
const PERSON = new LocalPersonUtils().person();

// The users holding `local`, and whatever gave it.
const localPeopleOf = (app: IsolationApp) =>
  app.db.prisma.userEntitlement.findMany({
    where: { entitlement: 'local' },
    select: { userId: true, givenBy: true },
  });

describe('POST /api/sign-ins/local on a hosted API', () => {
  let hosted: IsolationApp;

  beforeAll(async () => {
    hosted = await startIsolationApp();
  }, 120_000);

  afterAll(() => hosted.close());

  test('Given a hosted API, which has no local secret, when the main process or the dashboard asks the local sign-in, then 404 LOCAL_SIGN_IN_NOT_FOUND, before its body or headers are read, and nobody is made', async () => {
    const fromTheMainProcess = await signInLocally(hosted, LOCAL_SECRET);
    const fromTheDashboard = await signInLocally(hosted, LOCAL_SECRET, {
      Origin: hosted.config.dashboardOrigins[0] ?? '',
    });

    expect([fromTheMainProcess.status, fromTheDashboard.status]).toEqual([404, 404]);
    expect((await fromTheMainProcess.json()) as unknown).toMatchObject({
      code: 'LOCAL_SIGN_IN_NOT_FOUND',
    });
    expect(await localPeopleOf(hosted)).toEqual([]);
  });
});

describe("POST /api/sign-ins/local on a person's machine (D185)", () => {
  let local: IsolationApp;

  beforeAll(async () => {
    local = await startIsolationApp({ localSecret: LOCAL_SECRET });
  }, 120_000);

  afterAll(() => local.close());

  test("Given a secret that is not this machine's, when the main process signs in with it, then 401 LOCAL_SECRET_REFUSED, no token, nobody made, and the secret is never repeated", async () => {
    const response = await signInLocally(local, 'not the secret of this machine');

    expect(response.status).toBe(401);
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ code: 'LOCAL_SECRET_REFUSED' });
    expect(text).not.toContain('not the secret');
    expect(response.headers.get(DESKTOP_HEADERS.signInToken)).toBeNull();
    expect(await localPeopleOf(local)).toEqual([]);
  });

  test("Given a page, which no origin of a person's machine admits, when it presents the secret, then 403 ORIGIN_NOT_ALLOWED at the edge; and a Tillerly-Client naming no machine is 400 REQUEST_REJECTED: the local sign-in is the main process's only", async () => {
    const fromPage = await signInLocally(local, LOCAL_SECRET, { Origin: 'http://127.0.0.1:5173' });
    const unnamed = await signInLocally(local, LOCAL_SECRET, {
      [DESKTOP_HEADERS.client]: DESKTOP[DESKTOP_HEADERS.client],
    });

    expect(fromPage.status).toBe(403);
    expect((await fromPage.json()) as unknown).toMatchObject({ code: 'ORIGIN_NOT_ALLOWED' });
    expect(unnamed.status).toBe(400);
    expect((await unnamed.json()) as unknown).toMatchObject({ code: 'REQUEST_REJECTED' });
    expect(await localPeopleOf(local)).toEqual([]);
  });

  test('Given the first local sign-in, when the main process presents the secret, then 204 with a desktop token, and the person — the system user —, their own tenant and `local` are made', async () => {
    const response = await signInLocally(local, LOCAL_SECRET);

    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('set-cookie')).toBeNull();
    const me = meViewSchema.parse(
      await (await call(local, 'GET', '/api/me', bearing(tokenOf(response)))).json(),
    );
    expect(me.user).toMatchObject({ name: PERSON.name, email: PERSON.email });
    expect(me.entitlements).toEqual(['local']);
    expect(me.member).toBeNull();
    expect(me.tenants.map((tenant) => tenant.kind)).toEqual(['personal']);
    expect(await localPeopleOf(local)).toEqual([{ userId: me.user.id, givenBy: 'first_start' }]);
    const user = await local.db.prisma.user.findUniqueOrThrow({
      where: { id: me.user.id },
      select: { subject: true, passwordHash: true },
    });
    expect(user).toEqual({ subject: PERSON.subject, passwordHash: null });
  });

  test('Given the person made, when the main process signs in again, then the same person is signed in with a new token, and no other is made', async () => {
    const first = tokenOf(await signInLocally(local, LOCAL_SECRET));
    const again = await signInLocally(local, LOCAL_SECRET);

    expect(again.status).toBe(204);
    expect(tokenOf(again)).not.toBe(first);
    const ids = await Promise.all(
      [first, tokenOf(again)].map(
        async (token) =>
          meViewSchema.parse(await (await call(local, 'GET', '/api/me', bearing(token))).json())
            .user.id,
      ),
    );
    expect(new Set(ids).size).toBe(1);
    expect(await localPeopleOf(local)).toHaveLength(1);
  });

  test.each([
    [
      'a registration',
      '/api/registrations',
      { email: 'ada@acme.example', name: 'Ada', password: 'a long password' },
    ],
    ['a password reset', '/api/password-resets', { email: 'ada@acme.example' }],
    [
      'the sign-in with a password',
      '/api/sign-in',
      { email: 'ada@acme.example', password: 'a long password' },
    ],
    [
      "an invitation's link read",
      '/api/invitations/lookup',
      { token: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O' },
    ],
    [
      "a password link's read",
      '/api/password-links/lookup',
      { token: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O' },
    ],
  ])(
    "Given %s, a route of the phase 2 with no user, when it is asked of the API on a person's machine, then 403 ONLINE_INSTANCE_REQUIRED",
    async (_case, path, body) => {
      const response = await call(local, 'POST', path, DESKTOP, body);

      expect(response.status).toBe(403);
      expect((await response.json()) as unknown).toMatchObject({
        code: 'ONLINE_INSTANCE_REQUIRED',
      });
    },
  );

  test("Given the person, who holds `local` only, when they accept an invitation, then 403 ONLINE_ENTITLEMENT_REQUIRED; their own tenant's settings stay theirs to read and change", async () => {
    const token = tokenOf(await signInLocally(local, LOCAL_SECRET));
    const me = meViewSchema.parse(
      await (await call(local, 'GET', '/api/me', bearing(token))).json(),
    );
    const settings = `/api/tenants/${me.tenants[0]?.id ?? ''}/settings`;

    const accepted = await call(local, 'POST', '/api/invitations/accept', bearing(token), {
      token: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O',
    });
    const changed = await call(local, 'PATCH', settings, bearing(token), { logRetentionDays: 9 });

    expect(accepted.status).toBe(403);
    expect((await accepted.json()) as unknown).toMatchObject({
      code: 'ONLINE_ENTITLEMENT_REQUIRED',
    });
    expect(changed.status).toBe(200);
    expect(tenantSettingsViewSchema.parse(await changed.json())).toEqual({ logRetentionDays: 9 });
  });
});

describe('The first local sign-ins asked at once (one person per installation)', () => {
  let local: IsolationApp;

  beforeAll(async () => {
    local = await startIsolationApp({ localSecret: LOCAL_SECRET });
  }, 120_000);

  afterAll(() => local.close());

  test('Given no person yet, when five first sign-ins are asked at once, then one person is made, and every sign-in that answers is theirs', async () => {
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => signInLocally(local, LOCAL_SECRET)),
    );

    const people = await localPeopleOf(local);
    expect(people).toHaveLength(1);
    expect(await local.db.prisma.user.count({ where: { email: PERSON.email } })).toBe(1);
    const signedIn = answers.filter((answer) => answer.status === 204);
    expect(signedIn.length).toBeGreaterThan(0);
    const ids = await Promise.all(
      signedIn.map(
        async (answer) =>
          meViewSchema.parse(
            await (await call(local, 'GET', '/api/me', bearing(tokenOf(answer)))).json(),
          ).user.id,
      ),
    );
    expect(new Set(ids)).toEqual(new Set([people[0]?.userId]));
  });
});
