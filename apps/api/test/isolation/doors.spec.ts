import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { z } from 'zod';
import { ACTOR_DEFINITIONS } from '../../src/actors/actor-definitions';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import {
  DOORS,
  type DoorName,
  PATHS_OUTSIDE_A_TENANT,
  TENANT_PATH_PREFIX,
  isOutsideATenant,
  isTenantDoor,
} from './doors';
import { startIsolationApp, type IsolationApp } from './isolation-app';
import { Caller, type JsonValue } from './tenants';

// The inventory of the isolation audit (D121), on the service started whole: every route, tool and
// loop has a row of doors.ts and every row a door, none twice; every route under /api is under its
// tenant or one of the routes outside a tenant, each with its door, and a route of the work called
// without its tenant answers 404 ROUTE_NOT_FOUND (D174); every family has its spec; a door with a
// secret is exempt with a reason and a spec that exists, and the doors a code sent by email opens
// are secrets.
let app: IsolationApp;

beforeAll(async () => {
  app = await startIsolationApp();
}, 60_000);

afterAll(async () => {
  await app.close();
});

const pathOf = (door: string): string => door.split(' ')[1] ?? '';

// A route of the work's path with its tenant taken out, and no id of a row.
const withoutTenant = (door: DoorName): string =>
  pathOf(door)
    .replace(TENANT_PATH_PREFIX, '/api')
    .replace(/:[A-Za-z]+/g, 'no-such-id');

// A refusal's code, as the API's filter answers it.
const codeOf = (body: JsonValue): JsonValue => {
  const refusal = z.object({ code: z.string() }).safeParse(body);
  return refusal.success ? refusal.data.code : body;
};

// The doors the service has, as it started: its routes from Nest's metadata, the workflow MCP tools
// the actors' definitions give their sessions, the loops on an interval.
const doorsOfTheService = (): string[] =>
  app.routes
    .concat(Array.from(new Set(ACTOR_DEFINITIONS.flatMap(({ workflowTools }) => workflowTools))))
    .map((door) => (door.includes(' ') ? door : `tool ${door}`))
    .concat(app.loops.map((name) => `loop ${name}`))
    .sort();

describe('The doors of the API, each with its isolation test (D121)', () => {
  test('Given the service started, when its routes, tools and loops are listed, then each has a row of doors.ts, and each row a door', () => {
    expect(DOORS.map(({ door }): string => door).sort()).toEqual(doorsOfTheService());
  });

  test('Given every route under /api, when its path is read, then it is under its tenant or one of the routes outside a tenant, and each route outside a tenant has a door', () => {
    const ofTheApi = DOORS.map(({ door }): string => door).filter((door) =>
      pathOf(door).startsWith('/api/'),
    );

    expect(ofTheApi.filter((door) => isTenantDoor(door) === isOutsideATenant(door))).toEqual([]);
    expect(
      PATHS_OUTSIDE_A_TENANT.filter(
        (path) =>
          !ofTheApi.some((door) => pathOf(door) === path || pathOf(door).startsWith(`${path}/`)),
      ),
    ).toEqual([]);
  });

  test('Given a member signed in, when every route of the work is called without its tenant, then each answers 404 ROUTE_NOT_FOUND: there is no route there (D174)', async () => {
    const signedIn = await new Caller(app, { cookie: '' }).call(
      'POST /api/sign-in',
      '/api/sign-in',
      {
        email: app.config.devUserEmail,
        password: TEST_DEV_PASSWORD,
      },
    );
    const member = new Caller(app, { cookie: (signedIn.setCookie ?? '').split(';')[0] ?? '' });
    const ofTheWork = DOORS.map(({ door }): DoorName => door).filter((door) => isTenantDoor(door));
    const answers: [DoorName, number, JsonValue][] = [];
    for (const door of ofTheWork) {
      const answer = await member.call(door, withoutTenant(door));
      answers.push([door, answer.status, codeOf(answer.body)]);
    }

    expect(ofTheWork.length).toBeGreaterThan(0);
    expect(answers).toEqual(
      ofTheWork.map((door): [DoorName, number, JsonValue] => [door, 404, 'ROUTE_NOT_FOUND']),
    );
  });

  test('Given doors.ts, when its rows are read, then no door is listed twice', () => {
    const doors = DOORS.map(({ door }) => door);

    expect(doors.length).toBe(new Set(doors).size);
  });

  test('Given every family of doors.ts, when the test folder is read, then each has its spec', () => {
    const families = new Set(DOORS.map(({ family }) => family));

    expect(
      Array.from(families).filter(
        (family) => !existsSync(join(__dirname, `${family}.isolation.spec.ts`)),
      ),
    ).toEqual([]);
  });

  test('Given a door with a secret, when its row is read, then it is exempt with a reason and a spec that exists, and no other door is', () => {
    const exempt = DOORS.flatMap(({ door, exempt: why }) =>
      why === undefined ? [] : [{ door, reason: why.reason, spec: why.spec }],
    );

    expect(exempt.map(({ door }) => door)).toEqual(
      DOORS.filter(({ scope }) => scope === 'secret').map(({ door }) => door),
    );
    expect(
      exempt.filter(
        ({ reason, spec }) => reason === '' || !existsSync(join(__dirname, '..', spec)),
      ),
    ).toEqual([]);
  });

  test('Given the doors a code sent by email opens — a registration, a reset —, when their rows are read, then each is a secret', () => {
    const emailed = [
      'POST /api/registrations',
      'POST /api/registrations/verify',
      'POST /api/password-resets',
      'POST /api/password-resets/use',
    ];

    expect(
      DOORS.filter(({ door }) => emailed.includes(door)).map(({ door, scope }) => [door, scope]),
    ).toEqual(emailed.map((door) => [door, 'secret']));
  });
});
