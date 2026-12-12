import { describe, expect, test } from 'vitest';
import { MINUTE_MS } from '../../src/common/common.constants';
import type { FailureLimits, FailureWindow } from '../../src/rate-limit/rate-limit.interface';
import { FailureWindowUtils } from '../../src/rate-limit/utils/failure-window.utils';

// The bound of the failure windows kept, on a bound of three: the key that failed longest ago
// forgotten, a key failing again moved to the newest end, an ended window going first, none
// forgotten under the bound.
const AT = Date.parse('2026-10-22T10:00:00Z');
const windows = new FailureWindowUtils();
// A bound of three keys, so that the tests reach it in three failures, not in 10,000.
const LIMITS: FailureLimits = { failures: 1, windowMs: 10 * MINUTE_MS, maxWindows: 3 };

const failed = (keys: string[], at = AT): Map<string, FailureWindow> => {
  const map = new Map<string, FailureWindow>();
  keys.forEach((key) => windows.record(map, key, at, LIMITS));
  return map;
};

describe('FailureWindowUtils.record: the bound of the keys kept', () => {
  test('Given as many keys failing as the bound, when one more fails, then the one that failed longest ago is forgotten and the newest kept: addresses that never come back cannot fill the memory', () => {
    const map = failed(['a', 'b', 'c']);

    windows.record(map, 'newest', AT, LIMITS);

    expect([...map.keys()]).toEqual(['b', 'c', 'newest']);
  });

  test('Given a key failing again, when the bound is reached, then it was moved to the newest end and is kept, the next one going', () => {
    const map = failed(['a', 'b', 'c']);
    windows.record(map, 'a', AT + 1, LIMITS);

    windows.record(map, 'newest', AT + 2, LIMITS);

    expect([...map.keys()]).toEqual(['c', 'a', 'newest']);
  });

  test('Given an ended window among the keys at the bound, when one more fails, then the ended one goes first and every live one is kept', () => {
    const map = failed(['a']);
    windows.record(map, 'b', AT + 9 * MINUTE_MS, LIMITS);
    windows.record(map, 'c', AT + 9 * MINUTE_MS, LIMITS);

    windows.record(map, 'newest', AT + 10 * MINUTE_MS, LIMITS);

    expect([...map.keys()]).toEqual(['b', 'c', 'newest']);
  });

  test('Given fewer keys than the bound, when one more fails, then none is forgotten, the ended ones neither', () => {
    const map = failed(['a']);

    windows.record(map, 'b', AT + 20 * MINUTE_MS, LIMITS);

    expect([...map.keys()]).toEqual(['a', 'b']);
  });
});
