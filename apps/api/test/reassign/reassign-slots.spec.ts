import { describe, expect, test } from 'vitest';
import { ReassignSlotsUtils } from '../../src/reassign/utils/reassign-slots.utils';
import { deliveryTicket, humanAction, workRun } from './reassign-fixtures';

// ReassignSlotsUtils (D59): each moving ticket takes the new owner's next least busy resolver and
// its sessions go with it, a resolver's session of no moving ticket the next, a plan's turn keeps
// its slot; an open human action of a merged ticket takes the next resolver, one of a moving ticket
// stays with it.

const slots = new ReassignSlotsUtils();

describe('ReassignSlotsUtils', () => {
  test("Given the tickets and queued sessions moving, when the new owner's least busy resolvers are given, then each ticket takes the next one, its sessions go with it, a resolver's session of no moving ticket takes the next, and a plan's turn keeps its slot", () => {
    const given = slots.slotsOf({
      tickets: [
        deliveryTicket({ id: 'ticket-1', key: 'PAY-1' }),
        deliveryTicket({ id: 'ticket-2', key: 'PAY-2' }),
      ],
      actions: [],
      runs: [
        workRun({ id: 'review', ticketKey: 'PAY-2' }),
        workRun({ id: 'implementation', ticketKey: 'PAY-3' }),
        workRun({ id: 'turn', actorType: 'planner', slot: 1, ticketKey: null }),
        workRun({ id: 'running', status: 'running', ticketKey: 'PAY-1' }),
      ],
      picks: [3, 1, 2],
    });

    expect([...given.tickets]).toEqual([
      ['ticket-1', 3],
      ['ticket-2', 1],
    ]);
    expect([...given.keys]).toEqual([
      ['PAY-1', 3],
      ['PAY-2', 1],
    ]);
    expect([...given.runs]).toEqual([
      ['review', 1],
      ['implementation', 2],
      ['turn', 1],
    ]);
  });

  test("Given an open human action whose ticket was merged, when the work moves, then its key takes the next least busy resolver, a resolver the new owner has; an action of a moving ticket stays with its ticket's", () => {
    const given = slots.slotsOf({
      tickets: [deliveryTicket({ id: 'ticket-1', key: 'PAY-1' })],
      actions: [
        humanAction({ id: 'of-moving', ticketKey: 'PAY-1' }),
        humanAction({ id: 'of-merged', ticketKey: 'PAY-3', slot: 5 }),
      ],
      runs: [workRun({ id: 'implementation', ticketKey: 'PAY-4' })],
      picks: [2, 1, 2, 1],
    });

    expect([...given.keys]).toEqual([
      ['PAY-1', 2],
      ['PAY-3', 1],
    ]);
    expect([...given.runs]).toEqual([['implementation', 2]]);
  });
});
