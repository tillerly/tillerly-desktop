import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ANSWERS } from '@tillerly/contracts/answers.constants';
import {
  API_PREFIX,
  RUN_REPORTS,
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import { CONTROL_ROUTES, OUTSIDE_ANSWERS } from './support/inventory.constants';

// The inventory of the fake (D172), as the doors' of the API: every row of ANSWERS has its handler,
// every route of the Runner's RUNNER_ROUTES and every report of RUN_REPORTS has its handler, and every
// handler is a row of ANSWERS, a route listed by hand outside it, or the fake's control — none more.
let fake: FakeControlPlane;
let doors: Set<string>;

beforeAll(async () => {
  fake = await startFakeControlPlane(0);
  doors = new Set(fake.routes.map((route) => route.door));
});

afterAll(() => fake.close());

describe('the fake control plane, against the API it stands for', () => {
  test('Given the table of answers, then every row of it has a handler', () => {
    expect(Object.keys(ANSWERS).filter((door) => !doors.has(door))).toEqual([]);
  });

  test("Given the Runner's routes, then each of them, and each report of a run, has a handler", () => {
    const runner = `/${API_PREFIX}/${RUNNER_PATH}`;
    const paths = Array.from(doors).map((door) => door.split(' ')[1] ?? '');
    // The claim is under the pairings; every other route is the Runner's own.
    const pathOf = (route: string): string =>
      route === RUNNER_ROUTES.claim
        ? `${runner}/${RUNNER_ROUTES.pairings}/${route}`
        : `${runner}/${route}`;
    const routes = Object.values<string>(RUNNER_ROUTES).filter(
      (route) => !paths.some((path) => path.startsWith(pathOf(route))),
    );
    const reports = Object.values(RUN_REPORTS).filter(
      (report) => !paths.includes(`${runner}/${RUNNER_ROUTES.runs}/:id/${report}`),
    );
    expect(routes.concat(reports)).toEqual([]);
  });

  test('Given every handler, then it is a row of the table, a route listed outside it, or the control', () => {
    const known = new Set(Object.keys(ANSWERS).concat(OUTSIDE_ANSWERS, CONTROL_ROUTES));
    expect(Array.from(doors).filter((door) => !known.has(door))).toEqual([]);
  });

  test('Given the routes listed outside the table, then each has a handler, and none is a row of it', () => {
    expect(
      OUTSIDE_ANSWERS.filter((door) => !doors.has(door) || Object.hasOwn(ANSWERS, door)),
    ).toEqual([]);
  });

  test('Given the handlers, then no door is handled twice', () => {
    expect(fake.routes.length).toBe(doors.size);
  });
});
