import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { errorAnswerSchema } from '../../src/common/common.validators';
import { RATE_LIMIT_DEFAULTS } from '../../src/config/config.constants';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { bodyOf, get, post, type Called } from './own-way-in';

// A null character (U+0000) in a request, on the service started whole: PostgreSQL stores no text
// holding one, so the edge refuses it — in the target before any guard reads it, in the body once the
// rate limits and the guards let the caller in — 400 REQUEST_REJECTED, never the 500 of a statement the
// database refused.

// The routes of the development seed's organization, under it (D174).
const ORGANIZATION = `/api/tenants/${DEVELOPMENT_SEED.organizationId}`;
const NULL_CHARACTER = '\u0000';

let app: IsolationApp;
let cookie: string;

beforeAll(async () => {
  app = await startIsolationApp();
  cookie = (
    await post(app, '/api/sign-in', { email: 'developer@localhost', password: TEST_DEV_PASSWORD })
  ).cookie;
}, 120_000);

afterAll(() => app.close());

// The status and the code of a refusal, with the paths its issues name.
const refusalOf = (called: Called) => {
  const answer = bodyOf(errorAnswerSchema, called);
  return {
    status: called.status,
    code: answer.code,
    paths: (answer.issues ?? []).map(({ path }) => path),
  };
};

describe('A null character in a request', () => {
  test('Given an id in a path holding a null character, when it is read, then it is refused 400 REQUEST_REJECTED; an id of no row is still 404', async () => {
    const refused = await get(app, `${ORGANIZATION}/plans/%00`, cookie);
    const unknown = await get(app, `${ORGANIZATION}/plans/nope`, cookie);

    expect(refusalOf(refused)).toEqual({ status: 400, code: 'REQUEST_REJECTED', paths: [''] });
    expect(unknown.status).toBe(404);
  });

  test('Given a value of a query holding a null character, when the list is read, then it is refused 400 REQUEST_REJECTED', async () => {
    const refused = await get(app, `${ORGANIZATION}/runs?before=%00`, cookie);

    expect(refusalOf(refused)).toEqual({ status: 400, code: 'REQUEST_REJECTED', paths: [''] });
  });

  test("Given the tenant of a path holding a null character, when it is read, then it is refused 400 REQUEST_REJECTED before the member's guard reads it", async () => {
    const refused = await get(app, '/api/tenants/%00/projects', cookie);

    expect(refusalOf(refused)).toEqual({ status: 400, code: 'REQUEST_REJECTED', paths: [''] });
  });

  test('Given a body holding a null character in a text and in a text nested deeper, when it is sent, then it is refused 400 REQUEST_REJECTED naming the first place found, the shallowest, and nothing is stored; the same text without it is taken', async () => {
    const refused = await post(
      app,
      `${ORGANIZATION}/teams`,
      { tags: [{ label: NULL_CHARACTER }], name: `Mi${NULL_CHARACTER}ne` },
      cookie,
    );
    const taken = await post(app, `${ORGANIZATION}/teams`, { name: 'Mine' }, cookie);

    expect(refusalOf(refused)).toEqual({ status: 400, code: 'REQUEST_REJECTED', paths: ['name'] });
    expect(taken.status).toBe(201);
    expect(
      await app.db.prisma.team.count({
        where: { organizationId: DEVELOPMENT_SEED.organizationId, name: { startsWith: 'Mi' } },
      }),
    ).toBe(1);
  });

  test("Given a body nested a hundred thousand deep, which body-parser takes, when it is sent, then the edge reads it whole and the route's own schema refuses it — never a 500", async () => {
    const depth = 100_000;
    const response = await fetch(`${app.base}${ORGANIZATION}/teams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: new URL(app.config.dashboardUrl).origin,
      },
      body: `{"name":${'['.repeat(depth)}${']'.repeat(depth)}}`,
    });
    const answer = errorAnswerSchema.parse(await response.json());

    expect([response.status, answer.code]).toEqual([400, 'REQUEST_REJECTED']);
    expect(answer.message).not.toContain('U+0000');
  });

  test("Given a text of a body holding a null character sent by nobody signed in, when it arrives, then the member's guard refuses it first: the body is read only for a caller let in", async () => {
    const refused = await post(app, `${ORGANIZATION}/teams`, { name: `Mi${NULL_CHARACTER}ne` });

    expect([refused.status, bodyOf(errorAnswerSchema, refused).code]).toEqual([
      401,
      'NOT_SIGNED_IN',
    ]);
  });

  test('Given a caller past the rate limit of a route, when its body holds a null character, then the rate limit refuses it 429, not its body: within the limit, the same body was refused 400 naming its field', async () => {
    const lookup = (token: string) => post(app, '/api/invitations/lookup', { token });

    const within = await lookup(`a${NULL_CHARACTER}`);
    for (let sent = 1; sent < RATE_LIMIT_DEFAULTS.pairingPerMinute; sent += 1) {
      await lookup('no-such-invitation');
    }
    const past = await lookup(`a${NULL_CHARACTER}`);

    expect(refusalOf(within)).toEqual({ status: 400, code: 'REQUEST_REJECTED', paths: ['token'] });
    expect([past.status, bodyOf(errorAnswerSchema, past).code]).toEqual([429, 'TOO_MANY_REQUESTS']);
  });
});
