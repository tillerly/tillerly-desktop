import type { RunnerAnswer, MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import { FAST_MS } from '@/lib/query/cadences';
import { cadenceOf, type RunnerCadence } from './presence';

// What the dashboard asks the member's Runner — Check and Refresh of a harness, the listing
// of their folder — is answered on its own: the API says whether its answer is awaited, by
// its own clock, and the page reads again every FAST_MS until it is not.
const ANSWER_POLLING: Record<RunnerAnswer, number | null> = {
  none: null,
  waiting: FAST_MS,
  silent: null,
};

// What a page knows of the member's Runner's answers to what it asks it — Check, Refresh, a
// listing: how often the read an answer lands in is read again, whether a button spins, whether the
// Runner can be asked, and why it gives no answer now.
//
// How often a read the Runner's answer lands in is read: every FAST_MS while it is awaited,
// else at its own pace.
export const pollingOf = (answer: RunnerAnswer, otherwise: number | false): number | false =>
  ANSWER_POLLING[answer] ?? otherwise;

// The Runner's answer a read carries; none while the read is on its way or failed: nothing was asked
// that the page knows of.
export const answerOf = (read: { answer: RunnerAnswer } | undefined): RunnerAnswer =>
  read?.answer ?? 'none';

// A button spins while its request is sent, and while the API awaits the Runner's answer to it.
export const isAwaiting = (sending: boolean, answer: RunnerAnswer): boolean =>
  sending || answer === 'waiting';

// Where the member's Runner is, as the page knows it: its cadence, or not known (its read is on the
// way, or failed) — the API then decides, and refuses RUNNER_OFFLINE.
export type RunnerReach = RunnerCadence | 'unknown';

export const reachOf = (mine: MyRunnerView | undefined): RunnerReach =>
  mine === undefined ? 'unknown' : cadenceOf(mine.runner);

// Why the member's Runner gives no answer now — it cannot be asked, as its cadence says, or it did not
// answer what it was last asked —; each feature says it in its own words.
export type RunnerSilence = 'connecting' | 'offline' | 'none' | 'silent';

const REACH_SILENCE: Record<RunnerReach, RunnerSilence | null> = {
  online: null,
  connecting: 'connecting',
  offline: 'offline',
  none: 'none',
  unknown: null,
};

const ANSWER_SILENCE: Record<RunnerAnswer, RunnerSilence | null> = {
  none: null,
  waiting: null,
  silent: 'silent',
};

// Why the Runner cannot be asked, before whether it answered; none when it can be and did, or when
// it is not known.
export const silenceOf = (reach: RunnerReach, answer: RunnerAnswer): RunnerSilence | null =>
  REACH_SILENCE[reach] ?? ANSWER_SILENCE[answer];

// Whether the Runner is asked: online, or not known yet.
export const RUNNER_ASKABLE: Record<RunnerReach, boolean> = {
  online: true,
  connecting: false,
  offline: false,
  none: false,
  unknown: true,
};
