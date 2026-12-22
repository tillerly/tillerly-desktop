import { describe, expect, test } from 'vitest';
import { SessionTicketUtils } from '../../src/work/tickets/utils/session-ticket.utils';
import type { TicketStatus } from '../../src/work/work.types';

// SessionTicketUtils.keyOf: the ticket a resolver's session is on — of those it worked on, the one
// left in progress, the last changed when two are, else the one waiting for its member; with neither,
// the last changed; with none worked on, the one it was started for, or none. A failed session's help
// request and a Permission request both name it.
const sessionTickets = new SessionTicketUtils();

const ticket = (key: string, status: TicketStatus, minute: number) => ({
  key,
  status,
  updatedAt: new Date(Date.UTC(2026, 11, 17, 10, minute)),
});

describe('SessionTicketUtils.keyOf', () => {
  test('Given a session that pushed a ticket and moved to the next, when the pushed one changed since, then it is on the one left in progress', () => {
    const worked = [ticket('PAY-1', 'pr_open', 9), ticket('PAY-2', 'in_progress', 5)];

    expect(sessionTickets.keyOf({ worked, startedFor: 'PAY-1' })).toBe('PAY-2');
    expect(sessionTickets.keyOf({ worked: worked.toReversed(), startedFor: 'PAY-1' })).toBe(
      'PAY-2',
    );
  });

  test('Given a session that finished X-1 first and is on X-2, second alphabetically, when it is read, then it is on X-2, never the first of the sorted keys', () => {
    expect(
      sessionTickets.keyOf({
        worked: [ticket('X-1', 'pushed', 1), ticket('X-2', 'in_progress', 4)],
        startedFor: null,
      }),
    ).toBe('X-2');
  });

  test('Given a ticket in progress and one waiting for its member changed later, when it is read, then it is on the one in progress', () => {
    expect(
      sessionTickets.keyOf({
        worked: [ticket('PAY-1', 'in_progress', 1), ticket('PAY-2', 'needs_human', 8)],
        startedFor: null,
      }),
    ).toBe('PAY-1');
  });

  test('Given a session that pushed a ticket and asked on the next, when the pushed one changed since, then it is on the one waiting for its member', () => {
    expect(
      sessionTickets.keyOf({
        worked: [ticket('PAY-1', 'pr_open', 9), ticket('PAY-2', 'needs_human', 5)],
        startedFor: 'PAY-1',
      }),
    ).toBe('PAY-2');
  });

  test('Given two tickets in progress, or none unfinished, when it is read, then it is on the last changed', () => {
    expect(
      sessionTickets.keyOf({
        worked: [ticket('PAY-1', 'in_progress', 1), ticket('PAY-2', 'in_progress', 2)],
        startedFor: null,
      }),
    ).toBe('PAY-2');
    expect(
      sessionTickets.keyOf({
        worked: [ticket('PAY-2', 'pushed', 2), ticket('PAY-1', 'pushed', 1)],
        startedFor: 'PAY-9',
      }),
    ).toBe('PAY-2');
  });

  test('Given a session that claimed no ticket, when it is read, then it is on the one it was started for, or none', () => {
    expect(sessionTickets.keyOf({ worked: [], startedFor: 'PAY-3' })).toBe('PAY-3');
    expect(sessionTickets.keyOf({ worked: [], startedFor: null })).toBeNull();
  });
});
