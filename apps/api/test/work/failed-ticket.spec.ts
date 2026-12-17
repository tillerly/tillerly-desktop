import { describe, expect, test } from 'vitest';
import { FailedTicketUtils } from '../../src/work/stops/utils/failed-ticket.utils';
import type { TicketStatus } from '../../src/work/work.types';

// FailedTicketUtils.keyOf: the ticket a failed session asks its member about — of those it worked on,
// the one left in progress, the last changed when two are, else the one waiting for its member; with
// neither, the last changed;
// with none worked on, the one it was started for, or none.
const failed = new FailedTicketUtils();

const ticket = (key: string, status: TicketStatus, minute: number) => ({
  key,
  status,
  updatedAt: new Date(Date.UTC(2026, 11, 17, 10, minute)),
});

describe('FailedTicketUtils.keyOf', () => {
  test('Given a session that pushed a ticket and failed on the next, when the pushed one changed since, then it asks about the one left in progress', () => {
    const worked = [ticket('PAY-1', 'pr_open', 9), ticket('PAY-2', 'in_progress', 5)];

    expect(failed.keyOf({ worked, startedFor: 'PAY-1' })).toBe('PAY-2');
    expect(failed.keyOf({ worked: worked.toReversed(), startedFor: 'PAY-1' })).toBe('PAY-2');
  });

  test('Given a session that pushed a ticket and asked on the next before it failed, when the pushed one changed since, then it asks about the one waiting for its member', () => {
    expect(
      failed.keyOf({
        worked: [ticket('PAY-1', 'pr_open', 9), ticket('PAY-2', 'needs_human', 5)],
        startedFor: 'PAY-1',
      }),
    ).toBe('PAY-2');
  });

  test('Given two tickets in progress, or none, when it asks, then it asks about the last changed', () => {
    expect(
      failed.keyOf({
        worked: [ticket('PAY-1', 'in_progress', 1), ticket('PAY-2', 'in_progress', 2)],
        startedFor: null,
      }),
    ).toBe('PAY-2');
    expect(
      failed.keyOf({
        worked: [ticket('PAY-1', 'pushed', 1), ticket('PAY-2', 'pushed', 2)],
        startedFor: null,
      }),
    ).toBe('PAY-2');
  });

  test('Given a session that claimed no ticket, when it asks, then it asks about the one it was started for, or none', () => {
    expect(failed.keyOf({ worked: [], startedFor: 'PAY-3' })).toBe('PAY-3');
    expect(failed.keyOf({ worked: [], startedFor: null })).toBeNull();
  });
});
