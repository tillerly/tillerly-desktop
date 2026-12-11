import { describe, expect, test } from 'vitest';
import { ANSWERS } from '../../src/answers.constants';
import { DOORS, TENANT_DOORS } from '../isolation/doors';
import { publishedAnswers } from './answers';

// Every door of the API: the routes of before and their twins in a tenant.
const DOOR_NAMES: readonly string[] = DOORS.map(({ door }): string => door).concat(
  TENANT_DOORS.map(({ door }) => door),
);

// The answers the dashboard reads change by addition only (D173, D177): the API's integration tests
// parse every answer with today's schema and with each published version's (answers.ts, through the
// isolation audit's caller); this holds the tables to the routes the API has.
describe('The answers the dashboard reads (D177)', () => {
  test('Given the table of answers, when its routes are read, then each is a route of the API', () => {
    expect(Object.keys(ANSWERS).filter((door) => !DOOR_NAMES.includes(door))).toEqual([]);
  });

  test('Given the table of answers, when its routes are read, then none is the control panel’s (D178)', () => {
    expect(Object.keys(ANSWERS).filter((door) => door.includes('/api/platform'))).toEqual([]);
  });

  test('Given every published Tillerly Desktop (desktop-v*), when its table is read, then each route it reads is still a route of the API — none where git has no such tag', async () => {
    const versions = await publishedAnswers();

    // A clone with no tag desktop-v* parses with today's schemas only: the count says so.
    console.info(
      `Published Tillerly Desktop versions whose answers are parsed: ${versions.length === 0 ? 'none, today’s schemas only' : versions.map(({ version }) => version).join(', ')}`,
    );
    expect(
      versions.flatMap(({ version, answers }) =>
        Object.keys(answers)
          .filter((door) => !DOOR_NAMES.includes(door))
          .map((door) => `${version}: ${door}`),
      ),
    ).toEqual([]);
  });
});
