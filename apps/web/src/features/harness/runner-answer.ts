import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import { type RunnerReach, type RunnerSilence, silenceOf } from '@/features/my-runner';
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

const RUNNER_NOTE: Record<RunnerSilence, NonNullable<RunnerNote>> = {
  connecting: 'runner.connecting',
  offline: 'runner.offline',
  none: 'runner.none',
  silent: 'runner.silent',
};

// What is said under Check or Refresh: why the Runner cannot be asked, else that it did not answer.
export const askNoteOf = (reach: RunnerReach, answer: RunnerAnswer): RunnerNote => {
  const silence = silenceOf(reach, answer);
  return silence === null ? null : RUNNER_NOTE[silence];
};
