import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useCancelBuilderTicket, useQaDone, useStartBuilderTicket } from './queries';

// What each write of the Builder makes the dashboard read again, through `invalidatedBy`: Start and
// Cancel a session and a ticket (D197) — the slots, the Builder, Work, the plans and the alerts —;
// QA done the ticket alone. Cancel leaves the cancelled ticket's own read, which its page stops.
const SESSION_AND_TICKET = [
  'actors',
  'builder',
  'runs',
  'delivery',
  'projectTickets',
  'plans',
  'plan',
  'overview',
];

describe('the writes of the Builder', () => {
  test.each([
    [
      'a ticket started',
      () => invalidatedBy(useStartBuilderTicket, { key: 'PAY-1', projectId: 'project-checkout' }),
    ],
    ['a ticket cancelled', () => invalidatedBy(useCancelBuilderTicket, 'builder-ticket-1')],
  ])(
    'Given %s, when the API took it, then the sessions, the slots, the Builder, Work, the plans and the alerts are read again',
    async (_write, run) => {
      expect(await run()).toEqual(SESSION_AND_TICKET);
    },
  );

  test('Given QA done, when the API took it, then the ticket is read again where it shows, and no session', async () => {
    expect(await invalidatedBy(useQaDone, 'builder-ticket-1')).toEqual([
      'actors',
      'builder',
      'delivery',
      'projectTickets',
      'plans',
      'plan',
      'overview',
    ]);
  });
});
