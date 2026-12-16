import {
  PAIRING_CODE_IGNORED,
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_REFUSED,
} from '@tillerly/contracts/runners/runners.constants';
import { ApiError } from '@/lib/http/client';
import type {
  PairingRequestView,
  PairRunnerInput,
  RunnerView,
} from '@tillerly/contracts/runners/runners.types';
import { presenceOf } from '@/features/my-runner';

// The rules of Settings › This machine over the member's Runner and its pairing (its presence and the pace
// it is read at are my-runner's): what the page warns of, the Runner asking with the code typed (D77) and whether it
// can be paired, and what a pairing sends.
//
// What the page warns of under the Runner: refused at its last hello for a wire older than the API
// accepts (D117) — it ended, and waits to be updated —, or offline, its member's sessions waiting.
// Outdated first: started again as it is, it would be refused again.
export type RunnerNotice = 'outdated' | 'offline';

// In the application, the machine's state says itself where it is.
export const runnerNoticeOf = (runner: RunnerView, inApplication: boolean): RunnerNotice | null => {
  if (runner.outdated) {
    return 'outdated';
  }
  return !inApplication && presenceOf(runner) === 'offline' ? 'offline' : null;
};

// Whether a code as typed has all its characters, what the API reads it without aside: only then is
// the Runner asking with it looked for, and the API says whether it is one.
export const isWholeCode = (code: string): boolean =>
  code.replace(PAIRING_CODE_IGNORED, '').length === PAIRING_CODE_LENGTH;

// What the page says of the Runner asking with the code typed, before Pair with this code (D77): the
// code not whole yet, being read, the Runner found, no Runner asking with it, or the API failing.
export type AskingState = 'incomplete' | 'reading' | 'found' | 'notAsking' | 'failed';

interface AskingFacts {
  code: string;
  data: PairingRequestView | undefined;
  error: Error | null;
}

// The first state whose rule holds. A read again that fails wins over the Runner it found before: a
// Runner stopped, or a code paired meanwhile, is no longer one to pair.
const ASKING_RULES: readonly { holds: (facts: AskingFacts) => boolean; state: AskingState }[] = [
  { holds: ({ code }) => !isWholeCode(code), state: 'incomplete' },
  // No Runner asks with the code: mistyped, paired already or expired alike.
  {
    holds: ({ error }) => error instanceof ApiError && error.code === PAIRING_CODE_REFUSED,
    state: 'notAsking',
  },
  { holds: ({ error }) => error !== null, state: 'failed' },
  { holds: ({ data }) => data !== undefined, state: 'found' },
];

export const askingStateOf = (facts: AskingFacts): AskingState =>
  ASKING_RULES.find(({ holds }) => holds(facts))?.state ?? 'reading';

// Pair with this code is offered only once the page has named the Runner it pairs.
export const PAIRABLE: Record<AskingState, boolean> = {
  incomplete: false,
  reading: false,
  found: true,
  notAsking: false,
  failed: false,
};

// What Pair with this code sends: the code, and — when the page shows a Runner of the person's
// already, whose revocation it confirmed first — that this one replaces it. Without it, the API
// refuses a pairing while another machine of theirs is paired (RUNNER_ON_ANOTHER_MACHINE).
export const pairBodyOf = (code: string, replaces: RunnerView | null): PairRunnerInput => ({
  code,
  replace: replaces !== null,
});
