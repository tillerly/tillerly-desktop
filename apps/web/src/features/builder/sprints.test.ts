import { describe, expect, test } from 'vitest';
import { SPRINT_41, SPRINT_42, SPRINT_43 } from '@/mocks/fixtures/builder';
import { bySprintOrder, isInBacklog } from './sprints';
import type { TrackerSprint } from '@tillerly/contracts/connectors/trackers/trackers.types';

// Proves the order of the sprints — the active first, then the future ones from the next, then the
// closed ones from the latest — and the backlog: a ticket in no sprint or only in closed ones.
const SPRINT_39: TrackerSprint = { id: 139, name: 'PAYX Sprint 39', state: 'closed' };
const SPRINT_44: TrackerSprint = { id: 144, name: 'PAYX Sprint 44', state: 'future' };

describe('bySprintOrder', () => {
  test('Given sprints of every state, when they are sorted, then active first, then the future ones from the next, then the closed ones from the latest', () => {
    const sorted = [SPRINT_39, SPRINT_44, SPRINT_41, SPRINT_43, SPRINT_42].sort(bySprintOrder);
    expect(sorted.map((sprint) => sprint.id)).toEqual([142, 143, 144, 141, 139]);
  });
});

describe('isInBacklog', () => {
  test('Given the sprint a ticket is in now, when the backlog is asked for, then a ticket in no sprint or only in closed ones is in it', () => {
    expect(
      [null, SPRINT_41, SPRINT_42, SPRINT_43].map((sprint) => isInBacklog({ sprint })),
    ).toEqual([true, true, false, false]);
  });
});
