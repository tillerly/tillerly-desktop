import { describe, expect, test } from 'vitest';
import { ReconnectUtils } from '../../src/connection/utils/reconnect.utils';

// ReconnectUtils.delayAfter: after failures in a row the Runner waits longer each time to connect
// again, up to 3 s.

describe('ReconnectUtils.delayAfter', () => {
  test('Given failures in a row, when the Runner waits to connect again, then it waits longer each time, up to 3 s', () => {
    const reconnect = new ReconnectUtils();

    expect([0, 1, 2, 3, 4, 10].map((failures) => reconnect.delayAfter(failures))).toEqual([
      500, 500, 1_000, 2_000, 3_000, 3_000,
    ]);
  });
});
