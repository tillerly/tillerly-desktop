import { describe, expect, test } from 'vitest';
import { TICKET_STATUS } from '@/features/delivery';
import { IMPLEMENTATION_STATE } from '@/features/plans';
import { RUN_STATUS } from '@/features/runs';

// One tone per state, on every page (CONTEXT.md, Dashboard): the tables of several features that
// say the same word.
describe('one tone per state', () => {
  test('Given a merged ticket, when any page badges it, then it is ok: Work and a plan alike', () => {
    expect([TICKET_STATUS.merged.tone, IMPLEMENTATION_STATE.merged.tone]).toEqual(['ok', 'ok']);
  });

  test('Given something published, when it is badged, then it is ok: a ticket of a plan as a merged one', () => {
    expect([IMPLEMENTATION_STATE.not_requested.tone, TICKET_STATUS.merged.tone]).toEqual([
      'ok',
      'ok',
    ]);
  });

  test('Given something queued, when it is badged, then it waits on somebody else: a session and a planned ticket alike', () => {
    expect([RUN_STATUS.queued.tone, IMPLEMENTATION_STATE.queued.tone]).toEqual([
      'waiting',
      'waiting',
    ]);
  });
});
