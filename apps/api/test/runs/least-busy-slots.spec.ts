import { describe, expect, test } from 'vitest';
import { LeastBusySlotsUtils } from '../../src/runs/queue/utils/least-busy-slots.utils';

// `LeastBusySlotsUtils`: each piece of work goes to the least busy resolver at its turn, the work
// given before counted, resolver 1 first on a tie.
const leastBusy = new LeastBusySlotsUtils();

describe('LeastBusySlotsUtils', () => {
  test('Given resolvers with sessions, when work is given to them, then each piece goes to the least busy at its turn, the work given before counted, resolver 1 first on a tie', () => {
    const load = [
      { slot: 1, count: 2 },
      { slot: 2, count: 0 },
    ];

    expect(leastBusy.pick([1, 2, 3], load, 4)).toEqual([2, 3, 2, 3]);
    expect(leastBusy.pick([1, 2], [], 3)).toEqual([1, 2, 1]);
    expect(leastBusy.pick([1], load, 0)).toEqual([]);
  });
});
