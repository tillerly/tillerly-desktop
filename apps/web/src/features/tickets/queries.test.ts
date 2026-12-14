import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useResumeTicket } from './queries';

// What Resume makes the dashboard read again, through `invalidatedBy`: a ticket's write that queues
// a resolver session — the ticket where it shows, the projects that count it, and the sessions.
describe('the writes of a ticket', () => {
  test('Given a ticket resumed, when the API took it, then the sessions are read again too: a resolver session is queued', async () => {
    expect(await invalidatedBy(useResumeTicket, 'ticket-1')).toEqual([
      'actors',
      'builder',
      'runs',
      'delivery',
      'projectTickets',
      'plans',
      'plan',
      'overview',
      'workspace',
      'scan',
    ]);
  });
});
