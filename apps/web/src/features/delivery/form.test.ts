import { describe, expect, test } from 'vitest';
import { statusCorrectionOf, TICKET_STATUS_OPTIONS } from './form';

// A correction of a ticket's status: the body sends the status chosen alone, a value the contract
// does not have throws instead of being sent, and the select offers the six written statuses in the
// contract's order.

describe('a correction of a ticket status', () => {
  test('Given the status chosen in the select, when the body is built, then it sends that one field', () => {
    expect(statusCorrectionOf('merged')).toEqual({ status: 'merged' });
  });

  test('Given a value the contract does not have, when the body is built, then it throws instead of sending it', () => {
    expect(() => statusCorrectionOf('closed')).toThrow();
  });

  test('Given the select, when its options are listed, then they are the six statuses in the order of the contract', () => {
    expect(TICKET_STATUS_OPTIONS).toEqual([
      'in_progress',
      'pushed',
      'pr_open',
      'needs_human',
      'merged',
      'declined',
    ]);
  });
});
