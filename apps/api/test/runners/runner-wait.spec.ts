import { describe, expect, test } from 'vitest';
import { SECOND_MS } from '../../src/common/common.constants';
import { RUNNER_CONNECTING_MS } from '../../src/runners/runners.constants';
import { RunnerWaitUtils } from '../../src/runners/utils/runner-wait.utils';
import type { RunnerPresenceFacts } from '../../src/runners/runners.interface';
import type { RunnerState } from '../../src/runners/runners.types';

// Where a person's Runner is: not paired; connected; paired and never seen, connecting for
// RUNNER_CONNECTING_MS after its pairing; else offline — one rule, read by the waiting sessions'
// reason, the alert at read time and Settings › This machine's state.
const NOW = new Date('2026-12-02T10:00:00.000Z');
const ago = (ms: number): Date => new Date(NOW.getTime() - ms);

const factsOf = (
  paired: boolean,
  connected: boolean,
  pairedAt: Date,
  lastSeenAt: Date | null,
): RunnerPresenceFacts => ({
  runner: paired ? { pairedAt, lastSeenAt } : null,
  connected,
  now: NOW,
});

describe("Why a person's session waits for their Runner", () => {
  const waits = new RunnerWaitUtils();

  test.each([
    { label: 'not paired', state: 'not_paired', facts: factsOf(false, false, ago(0), null) },
    { label: 'connected', state: 'connected', facts: factsOf(true, true, ago(0), null) },
    {
      label: 'connected, a revoked row',
      state: 'not_paired',
      facts: factsOf(false, true, ago(0), null),
    },
    {
      label: 'never seen, paired 59 s ago',
      state: 'connecting',
      facts: factsOf(true, false, ago(59 * SECOND_MS), null),
    },
    {
      label: 'never seen, paired 61 s ago',
      state: 'offline',
      facts: factsOf(true, false, ago(61 * SECOND_MS), null),
    },
    {
      label: 'never seen, paired the window ago exactly',
      state: 'offline',
      facts: factsOf(true, false, ago(RUNNER_CONNECTING_MS), null),
    },
    {
      label: 'seen once, paired 30 s ago, gone',
      state: 'offline',
      facts: factsOf(true, false, ago(30 * SECOND_MS), ago(10 * SECOND_MS)),
    },
    {
      label: 'seen once, paired an hour ago, gone',
      state: 'offline',
      facts: factsOf(true, false, ago(3_600 * SECOND_MS), ago(60 * SECOND_MS)),
    },
  ] as const)(
    'Given a Runner $label, when its state is read, then it is $state',
    ({ state, facts }) => {
      expect(waits.stateOf(facts)).toBe(state);
    },
  );

  test('Given each state, when its wait is read, then it carries the state, and its reason names the person, and the machine when there is one; a connected Runner keeps no session waiting', () => {
    const waitIn = (state: RunnerState) =>
      waits.waitOf({ paused: false, state, memberName: 'Bea', machine: 'bea-laptop' });

    expect(waitIn('not_paired')).toEqual({
      state: 'not_paired',
      reason: "Bea's machine is not set up yet: see Settings › This machine",
    });
    expect(waitIn('connecting')).toEqual({
      state: 'connecting',
      reason: "Bea's machine (bea-laptop) is connecting",
    });
    expect(waitIn('offline')).toEqual({
      state: 'offline',
      reason: "Bea's machine (bea-laptop) is offline: open Tillerly Desktop on it",
    });
    expect(waitIn('connected')).toBeNull();
  });

  test.each(['not_paired', 'connecting', 'offline', 'connected'] as const)(
    'Given a person who paused their sessions, when the wait is read with their Runner %s, then it is the pause, naming the person: the Runner is not what they must fix',
    (state) => {
      expect(
        waits.waitOf({ paused: true, state, memberName: 'Bea', machine: 'bea-laptop' }),
      ).toEqual({
        state: 'paused',
        reason: "Bea's machine is paused: the session starts once it is resumed",
      });
    },
  );

  test('Given each state of a paired Runner, when Settings › This machine reads it, then it is online, connecting or offline', () => {
    expect(waits.presenceOf('connected')).toBe('online');
    expect(waits.presenceOf('connecting')).toBe('connecting');
    expect(waits.presenceOf('offline')).toBe('offline');
    expect(waits.presenceOf('not_paired')).toBe('offline');
  });
});
