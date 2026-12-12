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
import type { ComponentType } from 'react';
import type { DashboardClient } from '@/lib/desktop/desktop';

// The rules of Settings › Runner over the member's Runner and its pairing: its presence, what the
// page warns of, the pace it is read at, the Runner asking with the code typed (D77) and whether it
// can be paired, when Pair another machine opens, and what a pairing sends.
//
// Online; connecting — paired, never seen, within the API's RUNNER_CONNECTING_MS of its pairing —;
// or offline, its person's sessions waiting for it. The API says which (RunnerView.state), by the
// rule its waiting sessions' alert reads: the page never derives it.
export type RunnerPresence = RunnerView['state'];

// What a page shows of how this machine is paired or started, by where the dashboard runs (D180,
// D187): in a browser, that Tillerly Desktop does it; in the application, This machine besides.
export type HelpByClient = Readonly<Record<DashboardClient, ComponentType>>;

export const presenceOf = (runner: RunnerView): RunnerPresence => runner.state;

// What the page warns of under the Runner: refused at its last hello for a wire older than the API
// accepts (D117) — it ended, and waits to be updated —, or offline, its member's sessions waiting.
// Outdated first: started again as it is, it would be refused again.
export type RunnerNotice = 'outdated' | 'offline';

export const runnerNoticeOf = (runner: RunnerView): RunnerNotice | null => {
  if (runner.outdated) {
    return 'outdated';
  }
  return presenceOf(runner) === 'offline' ? 'offline' : null;
};

// What the page's reading pace depends on: the Runner's presence, or no Runner.
export type RunnerCadence = RunnerPresence | 'none';

export const cadenceOf = (runner: RunnerView | null): RunnerCadence =>
  runner === null ? 'none' : presenceOf(runner);

// Whether a code as typed has all its characters, what the API reads it without aside: only then is
// the Runner asking with it looked for, and the API says whether it is one.
export const isWholeCode = (code: string): boolean =>
  code.replace(PAIRING_CODE_IGNORED, '').length === PAIRING_CODE_LENGTH;

// What the page says of the Runner asking with the code typed, before Pair this Runner (D77): the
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

// Pair this Runner is offered only once the page has named the Runner it pairs.
export const PAIRABLE: Record<AskingState, boolean> = {
  incomplete: false,
  reading: false,
  found: true,
  notAsking: false,
  failed: false,
};

// Whether the way to pair another machine opens at once under the detail pane: when no worktree is
// chosen, or when the link of another Runner opened the page; under a worktree chosen it is a row
// that opens on a click, so the worktree keeps the pane.
export const pairAnotherOpensAt = (worktreeChosen: boolean, linkedCode: string): boolean =>
  !worktreeChosen || linkedCode !== '';

// What Pair this Runner sends: the code, and — when the page shows a Runner of the person's
// already, whose revocation it confirmed first — that this one replaces it. Without it, the API
// refuses a pairing while another machine of theirs is paired (RUNNER_ON_ANOTHER_MACHINE).
export const pairBodyOf = (code: string, replaces: RunnerView | null): PairRunnerInput => ({
  code,
  replace: replaces !== null,
});
