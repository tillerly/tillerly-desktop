import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import { type RunnerReach, type RunnerSilence, silenceOf } from '@/features/my-runner';
import type { DashboardClient } from '@/lib/desktop/desktop';
import type { GroupKey } from '@/lib/i18n/keys';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The member's Runner's answer to Check and Refresh, as the page reads it: the harnesses' answer,
// and the note said under the buttons when the Runner cannot be asked or did not answer.
//
// Check and Refresh ask the member's Runner; how its answer is awaited is the runner
// feature's. The harnesses' answer: awaited while any of them awaits one.
export const listAnswerOf = (harnesses: readonly HarnessView[] | undefined): RunnerAnswer =>
  harnesses?.some((harness) => harness.configuration.answer === 'waiting') ? 'waiting' : 'none';

// A note under Check or Refresh, or none.
export type RunnerNote = GroupKey<'harness', 'runner'> | null;

// By where the dashboard runs: a browser tells the person to open Tillerly Desktop on their machine,
// or that it is connecting;
// Tillerly Desktop's window is open on it, and gets it ready by itself: connecting or offline, it is
// not ready yet, never "online".
const RUNNER_NOTE_IN: Record<DashboardClient, Record<RunnerSilence, NonNullable<RunnerNote>>> = {
  browser: {
    connecting: 'runner.connecting',
    offline: 'runner.offline',
    none: 'runner.none',
    silent: 'runner.silent',
  },
  desktop: {
    connecting: 'runner.notReadyHere',
    offline: 'runner.notReadyHere',
    none: 'runner.none',
    silent: 'runner.silent',
  },
};

// What is said under Check or Refresh where the dashboard runs: why the Runner cannot be asked, else
// that it did not answer.
export const askNoteIn =
  (client: DashboardClient) =>
  (reach: RunnerReach, answer: RunnerAnswer): RunnerNote => {
    const silence = silenceOf(reach, answer);
    return silence === null ? null : RUNNER_NOTE_IN[client][silence];
  };
