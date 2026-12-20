import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  answersReader,
  doorOf,
  doorPatternsOf,
  metAnswerOf,
} from '../../../../scripts/answers.mjs';
import { ANSWERS } from '../../src/answers.constants';
import { errorAnswerSchema } from '../../src/common/common.validators';
import { parseAnswer } from './answers';

// The reader both kinds of test share (scripts/answers.mjs): which route a request is, and how
// an answer is read as every supported version of the dashboard reads it (D177).
const ME = 'GET /api/me';
const SIGNED_IN_USER = {
  user: { id: 'user-1', name: 'Developer', email: 'developer@acme.test' },
  superAdmin: false,
  member: null,
  tenants: [{ id: 'tenant-1', memberId: 'member-1', kind: 'personal', name: null, role: null }],
  entitlements: ['online'],
};

// A table of routes of the work, under the tenant (D174), of which one is literal where another
// has a parameter at its place.
const RUNS_TABLE = {
  'GET /api/tenants/:tenantId/runs/:id': z.object({ id: z.string() }),
  'GET /api/tenants/:tenantId/runs/costs': z.object({ totalUsd: z.number() }),
  'GET /api/tenants/:tenantId/runs/:id/logs': z.array(z.string()),
};

describe('The route of a request', () => {
  test('Given a literal route and one with a parameter at its place, when a path matches both, then it is the literal one, whatever the table’s order', () => {
    const patterns = doorPatternsOf(RUNS_TABLE);

    expect(doorOf(patterns, 'GET', '/api/tenants/tenant-1/runs/costs')).toBe(
      'GET /api/tenants/:tenantId/runs/costs',
    );
    expect(doorOf(patterns, 'GET', '/api/tenants/tenant-1/runs/run-1')).toBe(
      'GET /api/tenants/:tenantId/runs/:id',
    );
    expect(doorOf(patterns, 'GET', '/api/tenants/tenant-1/runs/run-1/logs')).toBe(
      'GET /api/tenants/:tenantId/runs/:id/logs',
    );
  });

  test('Given a route of the work asked without its tenant, when its route is asked, then there is none: it is served under the tenant alone', () => {
    const patterns = doorPatternsOf(RUNS_TABLE);

    expect(doorOf(patterns, 'GET', '/api/runs/costs')).toBeNull();
    expect(doorOf(patterns, 'GET', '/api/runs/run-1')).toBeNull();
  });

  test('Given a request of another method, or a path the table does not name, when its route is asked, then there is none', () => {
    const patterns = doorPatternsOf(RUNS_TABLE);

    expect(doorOf(patterns, 'POST', '/api/tenants/tenant-1/runs/costs')).toBeNull();
    expect(doorOf(patterns, 'GET', '/api/tenants/tenant-1/runs/run-1/logs/2')).toBeNull();
  });
});

describe('An answer read as the dashboard reads it', () => {
  test('Given an answer the dashboard reads whole, when it is read, then nothing is refused', async () => {
    await expect(
      parseAnswer(ME, { status: 200, json: true, body: SIGNED_IN_USER }),
    ).resolves.toBeUndefined();
  });

  test('Given an answer missing a field the dashboard reads, when it is read, then it is refused naming the route, the status and the version', async () => {
    await expect(
      parseAnswer(ME, { status: 200, json: true, body: { member: null } }),
    ).rejects.toThrow(/GET \/api\/me answered 200 what the dashboard cannot read \(today\):/);
  });

  test('Given a 2xx of a route the dashboard reads that is not JSON, when it is read, then it is refused', async () => {
    await expect(parseAnswer(ME, { status: 200, json: false, body: '<html>' })).rejects.toThrow(
      /the answer is not JSON/,
    );
  });

  test('Given an answer of no JSON that is no success — the proxy’s 502 while the API is away, a 304 —, when it is read, then it is not read', async () => {
    await expect(
      parseAnswer(ME, { status: 502, json: false, body: 'Bad Gateway' }),
    ).resolves.toBeUndefined();
    await expect(parseAnswer(ME, { status: 304, json: false, body: '' })).resolves.toBeUndefined();
  });

  test('Given an answer as a test met it, when its body is read, then it is JSON when it says so and has a body, its text else', () => {
    expect(metAnswerOf(200, 'application/json; charset=utf-8', '{"a":1}')).toStrictEqual({
      status: 200,
      json: true,
      body: { a: 1 },
    });
    expect(metAnswerOf(200, 'application/json', '')).toStrictEqual({
      status: 200,
      json: false,
      body: '',
    });
    expect(metAnswerOf(200, 'text/html', '<html>')).toStrictEqual({
      status: 200,
      json: false,
      body: '<html>',
    });
  });

  test('Given a refusal, when it is read, then it is read as every refusal is, its code and its message', async () => {
    await expect(
      parseAnswer(ME, {
        status: 401,
        json: true,
        body: { code: 'NOT_SIGNED_IN', message: 'Sign in' },
      }),
    ).resolves.toBeUndefined();
    await expect(
      parseAnswer(ME, { status: 401, json: true, body: SIGNED_IN_USER }),
    ).rejects.toThrow(/answered 401/);
  });

  test('Given an answer with no body, or of a route the dashboard does not read, when it is read, then it is not read', async () => {
    await expect(parseAnswer(ME, { status: 204, json: false, body: '' })).resolves.toBeUndefined();
    await expect(
      parseAnswer('POST /api/runner/hello', { status: 200, json: false, body: 'anything' }),
    ).resolves.toBeUndefined();
  });
});

// The path of a published version, run on every run with HEAD in a tag's place: its contracts
// taken out of git, its table imported through the reader, and every answer read by both versions.
describe('A published version read through the reader, HEAD in a tag’s place', () => {
  const reader = answersReader({
    answers: ANSWERS,
    refusal: errorAnswerSchema,
    folder: join(__dirname, '..', '..', '.published-desktops'),
    tags: () => ['HEAD'],
  });

  // A table changes by addition only (D173): every route HEAD's names is one of today's, which may
  // hold more until the change that adds them is committed.
  test('Given HEAD as the one published version, when its table is read, then each route it names is one of today’s', async () => {
    const published = await reader.published();
    const routes = Object.keys(published[0]?.answers ?? {});

    expect(published.map(({ version }) => version)).toStrictEqual(['HEAD']);
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.filter((route) => !Object.keys(ANSWERS).includes(route))).toStrictEqual([]);
  }, 60_000);

  test('Given an answer missing a field, when it is read, then today’s dashboard and HEAD’s each refuse it', async () => {
    const misread = await reader.misreadOf(ME, { status: 200, json: true, body: { member: null } });

    expect(misread.map(({ version }) => version)).toStrictEqual(['today', 'HEAD']);
    await expect(
      reader.misreadOf(ME, { status: 200, json: true, body: SIGNED_IN_USER }),
    ).resolves.toStrictEqual([]);
  }, 60_000);
});
