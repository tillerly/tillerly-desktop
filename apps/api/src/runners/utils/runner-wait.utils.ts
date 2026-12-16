import { Injectable } from '@nestjs/common';
import { RUNNER_CONNECTING_MS } from '../runners.constants';
import type { RunnerPresence, RunnerState, RunnerWaitState } from '../runners.types';
import type { RunnerPresenceFacts, RunnerWait, RunnerWaitFacts } from '../runners.interface';

// Why a member's session waits for their Runner, by where the Runner is. Its reason is stored
// as the run's blocked reason, which every member of the organization reads, and read again live by
// the waiting sessions' alert: the member is named, never "you". Its state goes with it, so that a wait
// is counted without reading the sentence (D150).
const WAITS: Record<RunnerWaitState | 'connected', (facts: RunnerWaitFacts) => RunnerWait | null> =
  {
    paused: ({ memberName }) => ({
      state: 'paused',
      reason: `${memberName}'s machine is paused: the session starts once it is resumed`,
    }),
    not_paired: ({ memberName }) => ({
      state: 'not_paired',
      reason: `${memberName}'s machine is not set up yet: see Settings › This machine`,
    }),
    connecting: ({ memberName, machine }) => ({
      state: 'connecting',
      reason: `${memberName}'s machine (${machine}) is connecting`,
    }),
    offline: ({ memberName, machine }) => ({
      state: 'offline',
      reason: `${memberName}'s machine (${machine}) is offline: open Tillerly Desktop on it`,
    }),
    connected: () => null,
  };

// By whether a Runner is paired, connected now, and within its window of connecting (never seen,
// paired less than RUNNER_CONNECTING_MS ago). A Runner connected whose row was revoked a moment ago
// is about to be dropped: it is not paired.
const STATES: Record<`${boolean}:${boolean}:${boolean}`, RunnerState> = {
  'true:true:true': 'connected',
  'true:true:false': 'connected',
  'true:false:true': 'connecting',
  'true:false:false': 'offline',
  'false:true:true': 'not_paired',
  'false:true:false': 'not_paired',
  'false:false:true': 'not_paired',
  'false:false:false': 'not_paired',
};

// A Runner's state as Settings › This machine says it. A view is only ever of a paired Runner: one whose row
// a revocation just ended reads as offline until the page reads again.
const PRESENCES: Record<RunnerState, RunnerPresence> = {
  not_paired: 'offline',
  connected: 'online',
  connecting: 'connecting',
  offline: 'offline',
};

// Where a member's Runner is (not paired, connecting, offline, connected), why their sessions wait
// for it — their pause before where it is (D204) —, and its presence on Settings › This machine: each a
// table above.
@Injectable()
export class RunnerWaitUtils {
  stateOf({ runner, connected, now }: RunnerPresenceFacts): RunnerState {
    const connecting =
      runner !== null &&
      runner.lastSeenAt === null &&
      now.getTime() - runner.pairedAt.getTime() < RUNNER_CONNECTING_MS;
    return STATES[`${runner !== null}:${connected}:${connecting}`];
  }

  waitOf(facts: RunnerWaitFacts): RunnerWait | null {
    return WAITS[facts.paused ? 'paused' : facts.state](facts);
  }

  presenceOf(state: RunnerState): RunnerPresence {
    return PRESENCES[state];
  }
}
