import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import { type RunnerReach, type RunnerSilence, silenceOf } from '@/features/my-runner';
import type { DashboardClient } from '@/lib/desktop/desktop';
import type { GroupKey } from '@/lib/i18n/keys';
import type {
  ScanFinding,
  ScanResult,
  ScanView,
} from '@tillerly/contracts/projects/projects.types';

// What the Projects page says of a listing of the folder by the member's Runner: its sentence
// (`scanSummary`), the clones not listed (`skippedCountOf`), the note on a Runner that cannot list
// it or did not answer (`scanNoteIn`, by where the dashboard runs), what of the last listing is said while a new one is awaited
// (`shownFindingOf`), and whether a listing landed (`listingLanded`).
export interface ScanSummary {
  key: GroupKey<'workspace', 'scan'>;
  values: { count: number; root: string; added: number; missing: number };
}

// What the last listing of the folder found: the repositories that left it are named only when
// there are some. The plural follows the repositories found.
export const scanSummary = ({ root, found, added, missing }: ScanResult): ScanSummary => ({
  key: missing > 0 ? 'scan.foundWithMissing' : 'scan.found',
  values: { count: found, root, added, missing },
});

// The repositories found and not listed (D48): on no code host, or another clone of a repository
// the member has already. Said only when there are some.
export const skippedCountOf = ({ skipped }: ScanResult): number | null =>
  skipped > 0 ? skipped : null;

// A note under the folder, or none.
export type ScanNote = GroupKey<'workspace', 'scan.runner'> | null;

// Why the member's Runner does not list the folder now: it cannot be asked — a folder
// saved meanwhile is listed once it can —, or it did not answer. By where the dashboard runs: a
// browser tells the person to open Tillerly Desktop on their machine; Tillerly Desktop's window is
// open on it, and gets it ready by itself.
const RUNNER_NOTE_IN: Record<DashboardClient, Record<RunnerSilence, NonNullable<ScanNote>>> = {
  browser: {
    connecting: 'scan.runner.connecting',
    offline: 'scan.runner.offline',
    none: 'scan.runner.none',
    silent: 'scan.runner.silent',
  },
  desktop: {
    connecting: 'scan.runner.notReadyHere',
    offline: 'scan.runner.notReadyHere',
    none: 'scan.runner.none',
    silent: 'scan.runner.silent',
  },
};

// What is said under the folder where the dashboard runs: why the Runner cannot list it, else that
// it did not answer.
export const scanNoteIn =
  (client: DashboardClient) =>
  (reach: RunnerReach, answer: RunnerAnswer): ScanNote => {
    const silence = silenceOf(reach, answer);
    return silence === null ? null : RUNNER_NOTE_IN[client][silence];
  };

// What the last listing came to is said while no ask awaits an answer: during a new one, or once it
// went unanswered, the last one's would read as the answer to it.
const FINDING_SHOWN: Record<RunnerAnswer, boolean> = { none: true, waiting: false, silent: false };

const NO_FINDING: ScanFinding = { result: null, failure: null };

export const shownFindingOf = (view: ScanView | undefined): ScanFinding =>
  view !== undefined && FINDING_SHOWN[view.answer]
    ? { result: view.result, failure: view.failure }
    : NO_FINDING;

// Whether a listing landed since the page last read one: what it saved is read again then. The first
// read the page makes is none — what it shows is read at once anyway —, nor is an answer the API no
// longer has (it restarted).
export const listingLanded = (
  seen: string | null | undefined,
  now: string | null | undefined,
): boolean => seen !== undefined && typeof now === 'string' && now !== seen;
