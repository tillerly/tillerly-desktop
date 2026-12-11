import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ACTOR_DEFINITIONS } from '../../src/actors/actor-definitions';
import { DOORS, TENANT_DOORS } from './doors';
import { startIsolationApp, type IsolationApp } from './isolation-app';

let app: IsolationApp;

beforeAll(async () => {
  app = await startIsolationApp();
}, 60_000);

afterAll(async () => {
  await app.close();
});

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
    expect(
      DOORS.map(({ door }): string => door)
        .concat(TENANT_DOORS.map(({ door }) => door))
        .sort(),
    ).toEqual(doorsOfTheService());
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
