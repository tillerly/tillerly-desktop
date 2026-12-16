import { describe, expect, test } from 'vitest';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';

// The codes of `BlockedUtils` (D150): a reason of the preparation waits as `other`, cancelled only
// when asked; a Runner away waits with the code of where it is, and a connected Runner blocks
// nothing.
const blocked = new BlockedUtils();

describe('Why a queued run waits, and its code (D150)', () => {
  test('Given a reason of the preparation, when the run is blocked, then it waits with the code other, cancelled only when asked', () => {
    expect(blocked.of('The harness has no default model')).toEqual({
      ok: false,
      reason: 'The harness has no default model',
      code: 'other',
      cancel: false,
    });
    expect(blocked.of('The plan no longer exists', true)).toMatchObject({
      code: 'other',
      cancel: true,
    });
  });

  test("Given where the owner's Runner is, when the run waits for it, then its code says where, and a connected Runner blocks nothing", () => {
    expect(blocked.runner({ state: 'offline', reason: 'Bea’s Runner is offline' })).toEqual({
      ok: false,
      reason: 'Bea’s Runner is offline',
      code: 'runner_offline',
      cancel: false,
    });
    expect(
      blocked.runner({ state: 'not_paired', reason: "Bea's machine is not set up yet" }),
    ).toEqual({
      ok: false,
      reason: "Bea's machine is not set up yet",
      code: 'runner_not_paired',
      cancel: false,
    });
    expect(blocked.runner(null)).toBeNull();
  });
});
