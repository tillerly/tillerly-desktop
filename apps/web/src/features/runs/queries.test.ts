import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useCancelRun } from './queries';

// What a cancelled session makes the dashboard read again, through `invalidatedBy`: its slot and
// whatever it worked on — the tickets of Work and the Builder, the plans, the overview.
describe('the writes of the sessions', () => {
  test('Given a session cancelled, when the API took it, then its slot and whatever it worked on are read again: a ticket, a plan', async () => {
    expect(await invalidatedBy(useCancelRun, 'run-1')).toEqual([
      'actors',
      'builder',
      'runs',
      'delivery',
      'projectTickets',
      'plans',
      'plan',
      'overview',
    ]);
  });
});
