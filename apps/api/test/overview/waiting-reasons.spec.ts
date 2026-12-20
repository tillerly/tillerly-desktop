import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { WaitingReasonsUtils } from '../../src/overview/utils/waiting-reasons.utils';
import type { RunnerWait } from '../../src/runners/runners.interface';
import type { WaitingReason } from '../../src/runs/views/views.interface';

// The waiting sessions' alert at read time: a wait for the person's Runner is said by the
// Runner's state now, never by the sentence stored when the session was prepared; any other wait,
// and one stored before its code was, by its sentence; each with the page its Fix it opens — the
// machine's for a wait its state says, Settings for any other.
const reasons = new WaitingReasonsUtils(new OptionalUtils());

const STORED_OFFLINE: WaitingReason = {
  reason: "Bea's machine (bea-laptop) is offline: open Tillerly Desktop on it",
  code: 'runner_offline',
};
const STORED_CONNECTING: WaitingReason = {
  reason: "Bea's machine (bea-laptop) is connecting",
  code: 'runner_connecting',
};
const STORED_PAUSED: WaitingReason = {
  reason: "Bea's machine is paused: the session starts once it is resumed",
  code: 'paused',
};
const NO_CONNECTOR: WaitingReason = {
  reason:
    'service-59 has no Tickets connector: choose it on Settings › Projects, or cancel this run',
  code: 'other',
};
const BEFORE_ITS_CODE: WaitingReason = { reason: 'Your harness is not ready', code: null };

const CONNECTING: RunnerWait = {
  state: 'connecting',
  reason: "Bea's machine (bea-laptop) is connecting",
};
const OFFLINE: RunnerWait = {
  state: 'offline',
  reason: "Bea's machine (bea-laptop) is offline: open Tillerly Desktop on it",
};

const PAUSED: RunnerWait = { state: 'paused', reason: STORED_PAUSED.reason };

// A reason as the alert says it, and where its Fix it goes.
const onTheMachine = (reason: string) => ({ reason, link: '/settings/runner' });
const inSettings = (reason: string) => ({ reason, link: '/settings' });

describe("The waiting sessions' reasons, read at read time", () => {
  test('Given sessions stored connecting, when the Runner is offline now, then each says offline', () => {
    expect(reasons.reasonsOf([STORED_CONNECTING, STORED_CONNECTING], OFFLINE)).toEqual([
      onTheMachine(OFFLINE.reason),
      onTheMachine(OFFLINE.reason),
    ]);
  });

  test('Given a session stored offline, when the Runner is connecting now, then it says connecting', () => {
    expect(reasons.reasonsOf([STORED_OFFLINE], CONNECTING)).toEqual([
      onTheMachine(CONNECTING.reason),
    ]);
  });

  test('Given sessions waiting for the Runner, when it is connected now, then none of them is said', () => {
    expect(reasons.reasonsOf([STORED_OFFLINE, STORED_CONNECTING], null)).toEqual([]);
  });

  test('Given a wait of another kind, or one stored before its code, then its own sentence is said, whatever the Runner', () => {
    expect(reasons.reasonsOf([NO_CONNECTOR, BEFORE_ITS_CODE], CONNECTING)).toEqual([
      inSettings(NO_CONNECTOR.reason),
      inSettings(BEFORE_ITS_CODE.reason),
    ]);
    expect(reasons.reasonsOf([NO_CONNECTOR], null)).toEqual([inSettings(NO_CONNECTOR.reason)]);
  });
});

describe("The sessions the person's pause holds (D204)", () => {
  test('Given sessions waiting for the machine, when the person is paused now, then they are counted as held by the pause and say no reason of their own; a wait of another kind keeps its sentence', () => {
    const waiting = [STORED_PAUSED, STORED_OFFLINE, NO_CONNECTOR];

    expect(reasons.pausedCountOf(waiting, PAUSED)).toBe(2);
    expect(reasons.reasonsOf(waiting, PAUSED)).toEqual([inSettings(NO_CONNECTOR.reason)]);
  });

  test('Given a session stored paused, when the person resumed, then none is held, and it says where the Runner is now, if it is away', () => {
    expect(reasons.pausedCountOf([STORED_PAUSED], null)).toBe(0);
    expect(reasons.pausedCountOf([STORED_PAUSED], OFFLINE)).toBe(0);
    expect(reasons.reasonsOf([STORED_PAUSED], OFFLINE)).toEqual([onTheMachine(OFFLINE.reason)]);
    expect(reasons.reasonsOf([STORED_PAUSED], null)).toEqual([]);
  });
});
