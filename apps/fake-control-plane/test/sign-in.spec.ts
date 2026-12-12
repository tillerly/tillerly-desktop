import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { meViewSchema } from '@tillerly/contracts/members/members.validators';
import { TENANT_NOT_FOUND } from '@tillerly/contracts/tenants/tenants.constants';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import { REFUSAL_CODES } from '../src/http/http.constants';
import { DESKTOP_HEADERS } from '@tillerly/runner/protocol/desktop/desktop.constants';
import {
  SIGN_IN_COOKIE,
  SIGN_IN_REFUSED,
  TWO_IDENTITIES,
} from '../src/identity/identity.constants';
import { ACME_TENANT, EXAMPLE_PERSON, PERSONAL_TENANT } from '../src/world/world.constants';

// The sign-in (D172): by the browser's cookie, or by Tillerly Desktop's headers — its token
// in a header of the answer, no cookie, a bearer after —; never both on one request; ended by DELETE.
//
// The cookie; the desktop's headers, its token and no cookie, the bearer after; a `Tillerly-Client`
// of another shape or with no device refused; a cookie and a bearer refused; a wrong password; a
// sign-in ended; a route of the work under a tenant of the person's, under another
// (`TENANT_NOT_FOUND`), and outside a tenant (no route); `/api/runners/mine` answered, and not
// under a tenant.
let fake: FakeControlPlane;
let base = '';
const CREDENTIALS = JSON.stringify({
  email: EXAMPLE_PERSON.email,
  password: EXAMPLE_PERSON.password,
});
const JSON_TYPE = { 'Content-Type': 'application/json' };
const DESKTOP = {
  'Content-Type': 'application/json',
  [DESKTOP_HEADERS.client]: 'desktop/0.1.0',
  [DESKTOP_HEADERS.deviceName]: 'acme-laptop',
};

const signIn = (headers: Record<string, string>): Promise<Response> =>
  fetch(`${base}/api/sign-in`, { method: 'POST', headers, body: CREDENTIALS });

beforeAll(async () => {
  fake = await startFakeControlPlane(0);
  base = `http://127.0.0.1:${fake.port}`;
});

afterAll(() => fake.close());

describe('signing in to the fake', () => {
  test('Given the browser, when the example person signs in, then a cookie carries the sign-in and /api/me names them, their own tenant first', async () => {
    const answer = await signIn(JSON_TYPE);
    const cookie = (answer.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    expect(answer.status).toBe(204);
    expect(cookie.startsWith(`${SIGN_IN_COOKIE}=`)).toBe(true);
    const me = meViewSchema.parse(
      await (await fetch(`${base}/api/me`, { headers: { Cookie: cookie } })).json(),
    );
    expect(me.user.email).toBe(EXAMPLE_PERSON.email);
    expect(me.tenants.map((tenant) => tenant.id)).toEqual([PERSONAL_TENANT.id, ACME_TENANT.id]);
  });

  test("Given Tillerly Desktop's headers, when it signs in, then the token comes in its header with no cookie, and a bearer reads /api/me", async () => {
    const answer = await signIn(DESKTOP);
    const token = answer.headers.get(DESKTOP_HEADERS.signInToken) ?? '';
    expect(answer.status).toBe(204);
    expect(answer.headers.get('set-cookie')).toBeNull();
    expect(token.length).toBeGreaterThan(30);
    const me = await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${token}` } });
    expect(me.status).toBe(200);
  });

  test('Given a Tillerly-Client of another shape, or with no device named, when it signs in, then it is refused REQUEST_REJECTED as the API refuses it, with no token and no cookie', async () => {
    const shapes: Record<string, string>[] = [
      {
        'Content-Type': 'application/json',
        [DESKTOP_HEADERS.client]: 'desktop',
        [DESKTOP_HEADERS.deviceName]: 'acme-laptop',
      },
      { 'Content-Type': 'application/json', [DESKTOP_HEADERS.client]: 'desktop/0.1.0' },
    ];
    for (const shape of shapes) {
      const refused = await signIn(shape);
      expect(refused.status).toBe(400);
      expect(((await refused.json()) as { code: string }).code).toBe('REQUEST_REJECTED');
      expect(refused.headers.get(DESKTOP_HEADERS.signInToken)).toBeNull();
      expect(refused.headers.get('set-cookie')).toBeNull();
    }
  });

  test('Given a request with a cookie and a bearer, then it is refused: one identity per request', async () => {
    const cookie = ((await signIn(JSON_TYPE)).headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const token = (await signIn(DESKTOP)).headers.get(DESKTOP_HEADERS.signInToken) ?? '';
    const both = await fetch(`${base}/api/me`, {
      headers: { Cookie: cookie, Authorization: `Bearer ${token}` },
    });
    expect(both.status).toBe(400);
    expect(((await both.json()) as { code: string }).code).toBe(TWO_IDENTITIES.code);
  });

  test('Given a wrong password, then the sign-in is refused SIGN_IN_REFUSED, and no request is signed in', async () => {
    const wrong = await fetch(`${base}/api/sign-in`, {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ email: EXAMPLE_PERSON.email, password: 'not it' }),
    });
    expect(wrong.status).toBe(401);
    expect(((await wrong.json()) as { code: string }).code).toBe(SIGN_IN_REFUSED.code);
    expect(wrong.headers.get('set-cookie')).toBeNull();
    expect(wrong.headers.get(DESKTOP_HEADERS.signInToken)).toBeNull();
  });

  test('Given a desktop sign-in, when it is ended, then its bearer reads nothing more', async () => {
    const token = (await signIn(DESKTOP)).headers.get(DESKTOP_HEADERS.signInToken) ?? '';
    const headers = { Authorization: `Bearer ${token}` };
    expect((await fetch(`${base}/api/sign-in`, { method: 'DELETE', headers })).status).toBe(204);
    expect((await fetch(`${base}/api/me`, { headers })).status).toBe(401);
  });

  test("Given a route of the work under a tenant of the person's, then it acts in that tenant; under another, it is refused TENANT_NOT_FOUND; outside a tenant, it is no route", async () => {
    const cookie = ((await signIn(JSON_TYPE)).headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const own = await fetch(`${base}/api/tenants/${PERSONAL_TENANT.id}/runs`, {
      headers: { Cookie: cookie },
    });
    const acme = await fetch(`${base}/api/tenants/${ACME_TENANT.id}/runs`, {
      headers: { Cookie: cookie },
    });
    const other = await fetch(`${base}/api/tenants/tenant-elsewhere/runs`, {
      headers: { Cookie: cookie },
    });
    const outside = await fetch(`${base}/api/runs`, { headers: { Cookie: cookie } });
    expect(((await own.json()) as { items: object[] }).items).toEqual([]);
    expect(((await acme.json()) as { items: object[] }).items.length).toBeGreaterThan(0);
    expect(other.status).toBe(404);
    expect(((await other.json()) as { code: string }).code).toBe(TENANT_NOT_FOUND);
    expect(outside.status).toBe(404);
    expect(((await outside.json()) as { code: string }).code).toBe(REFUSAL_CODES.noRoute);
  });

  test("Given a person's Runner, which is no tenant's (D175), then /api/runners/mine answers, and is not served under a tenant of theirs", async () => {
    const cookie = ((await signIn(JSON_TYPE)).headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const mine = await fetch(`${base}/api/runners/mine`, { headers: { Cookie: cookie } });
    const underTenant = await fetch(`${base}/api/tenants/${ACME_TENANT.id}/runners/mine`, {
      headers: { Cookie: cookie },
    });
    expect(mine.status).toBe(200);
    expect(underTenant.status).toBe(404);
  });
});
