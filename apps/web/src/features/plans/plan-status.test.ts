import { describe, expect, test } from 'vitest';
import { isPublishing, plannerRunOf } from './plan-status';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';

// A plan's state as the page reads it: only a planner run is a planner turn, and only `publishing`
// locks the drafts.

const turn = (overrides: Partial<PlanActiveRun> = {}): PlanActiveRun => ({
  id: 'run-turn-2',
  actorType: 'planner',
  status: 'running',
  blockedReason: null,
  startedAt: '2026-10-01T08:15:00.000Z',
  ...overrides,
});

describe('plannerRunOf', () => {
  test('Given an active run, when the planner turn is asked for, then only a planner run is one', () => {
    expect(plannerRunOf({ activeRun: turn() })?.id).toBe('run-turn-2');
    expect(plannerRunOf({ activeRun: turn({ actorType: 'publisher' }) })).toBeNull();
    expect(plannerRunOf({ activeRun: null })).toBeNull();
  });
});

describe('isPublishing', () => {
  test('Given each status, when the drafts ask whether they can change, then only publishing locks them', () => {
    expect(
      (['draft', 'publishing', 'published', 'publish_failed'] as const).map((status) =>
        isPublishing({ status }),
      ),
    ).toEqual([false, true, false, false]);
  });
});
