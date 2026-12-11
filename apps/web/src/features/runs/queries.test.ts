import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useCancelRun } from './queries';

describe('the writes of the sessions', () => {
  test('Given a session cancelled, when the API took it, then its slot and whatever it worked on are read again: a ticket, a plan', async () => {
    expect(await invalidatedBy(useCancelRun, 'run-1')).toEqual([
      'actors',
      'runs',
      'delivery',
      'projectTickets',
      'plans',
      'plan',
      'overview',
    ]);
  });
});
