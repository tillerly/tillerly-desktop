import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useDeleteTicket, useSetHumanActionDone, useUpdateTicket } from './queries';

// What each write of Work makes the dashboard read again, through `invalidatedBy`: a ticket's
// status changed or removed — its slot, its Builder ticket, the tickets of the projects, the plans,
// the overview and the projects —; a human action ticked, only
// Work, the slots, the overview and the projects.

const TICKET_READERS = [
  'actors',
  'builder',
  'delivery',
  'projectTickets',
  'plans',
  'plan',
  'overview',
  'workspace',
  'scan',
];

describe('the writes of Work', () => {
  test.each([
    [
      'a ticket whose status changed',
      () => invalidatedBy(useUpdateTicket, { id: 'ticket-1', body: { status: 'merged' } }),
    ],
    ['a ticket removed', () => invalidatedBy(useDeleteTicket, 'ticket-1')],
  ])(
    'Given %s, when the API took it, then its slot, its Builder ticket, the tickets of the projects, the plans, the overview and the projects are read again',
    async (_write, run) => {
      expect(await run()).toEqual(TICKET_READERS);
    },
  );

  test('Given a human action ticked, when the API took it, then Work, the slots, the overview and the projects are read again, and nothing else', async () => {
    expect(await invalidatedBy(useSetHumanActionDone, { id: 'action-1', done: true })).toEqual([
      'actors',
      'delivery',
      'overview',
      'workspace',
      'scan',
    ]);
  });
});
