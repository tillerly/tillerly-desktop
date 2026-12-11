import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { WaitingReasonsUtils } from '../../src/overview/utils/waiting-reasons.utils';
import type { RunnerWait } from '../../src/runners/runners.interface';
import type { WaitingReason } from '../../src/runs/views/views.interface';

// The waiting sessions' alert at read time: a wait for the person's Runner is said by the
// Runner's state now, never by the sentence stored when the session was prepared; any other wait,
// and one stored before its code was, by its sentence.
const reasons = new WaitingReasonsUtils(new OptionalUtils());

const STORED_OFFLINE: WaitingReason = {
  reason: "Bea's Runner (bea-laptop) is offline: start it on that machine",
  code: 'runner_offline',
};
const STORED_CONNECTING: WaitingReason = {
  reason: "Bea's Runner (bea-laptop) is connecting",
  code: 'runner_connecting',
};
const NO_CONNECTOR: WaitingReason = {
  reason:
    'service-59 has no Tickets connector: choose it on Settings › Projects, or cancel this run',
  code: 'other',
};
const BEFORE_ITS_CODE: WaitingReason = { reason: 'Your harness is not ready', code: null };

const CONNECTING: RunnerWait = {
  state: 'connecting',
  reason: "Bea's Runner (bea-laptop) is connecting",
};
const OFFLINE: RunnerWait = {
  state: 'offline',
  reason: "Bea's Runner (bea-laptop) is offline: start it on that machine",
};

describe("The waiting sessions' reasons, read at read time", () => {
  test('Given sessions stored connecting, when the Runner is offline now, then each says offline', () => {
    expect(reasons.reasonsOf([STORED_CONNECTING, STORED_CONNECTING], OFFLINE)).toEqual([
      OFFLINE.reason,
      OFFLINE.reason,
    ]);
  });

  test('Given a session stored offline, when the Runner is connecting now, then it says connecting', () => {
    expect(reasons.reasonsOf([STORED_OFFLINE], CONNECTING)).toEqual([CONNECTING.reason]);
  });

  test('Given sessions waiting for the Runner, when it is connected now, then none of them is said', () => {
    expect(reasons.reasonsOf([STORED_OFFLINE, STORED_CONNECTING], null)).toEqual([]);
  });

  test('Given a wait of another kind, or one stored before its code, then its own sentence is said, whatever the Runner', () => {
    expect(reasons.reasonsOf([NO_CONNECTOR, BEFORE_ITS_CODE], CONNECTING)).toEqual([
      NO_CONNECTOR.reason,
      BEFORE_ITS_CODE.reason,
    ]);
    expect(reasons.reasonsOf([NO_CONNECTOR], null)).toEqual([NO_CONNECTOR.reason]);
  });
});
