import type {
  DesktopStart,
  DesktopStartPhase,
  StartFailure,
  StartFailureKind,
} from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import type { ParseKeys, TFunction } from 'i18next';
import { READY_START, type DashboardClient } from '@/lib/desktop/desktop';

// This machine's API's start as the dashboard shows it: the screen by
// phase, the failed start's title by kind, and the details Copy the details writes.
//
// What stands in place of the dashboard, by the phase of the start: nothing once it is ready.
export type StartScreen = 'starting' | 'waitingKeychain' | 'failed' | 'signInRefused' | null;

// The screens that wait, the start's or the system's keychain's.
export type WaitingScreen = Extract<StartScreen, 'starting' | 'waitingKeychain'>;

// The words of a screen that waits: its title and what it says.
export interface WaitingWords {
  title: ParseKeys<'desktopStart'>;
  body: ParseKeys<'desktopStart'>;
}

export const START_SCREEN: Readonly<Record<DesktopStartPhase, StartScreen>> = {
  reading: 'starting',
  installing: 'starting',
  starting: 'starting',
  ready: null,
  failed: 'failed',
  sign_in_refused: 'signInRefused',
  waiting_keychain: 'waitingKeychain',
};

// The words of the screen that waits, by why it waits: the start, or the system's keychain, locked.
export const WAITING_WORDS: Readonly<Record<WaitingScreen, WaitingWords>> = {
  starting: { title: 'starting.title', body: 'starting.body' },
  waitingKeychain: { title: 'keychain.title', body: 'keychain.body' },
};

// The failed start's title, by what failed: the migration, PostgreSQL or the API.
export const FAILED_TITLE: Readonly<Record<StartFailureKind, ParseKeys<'desktopStart'>>> = {
  migration: 'failed.title.migration',
  postgres: 'failed.title.postgres',
  api: 'failed.title.api',
};

// The start before the application told any: in Tillerly Desktop, still being read — no page asks the
// API before its start is known —; in a browser, ready.
export const FIRST_START: Readonly<Record<DashboardClient, DesktopStart>> = {
  desktop: { phase: 'reading', failure: null, refusal: null, version: '' },
  browser: READY_START,
};

// The screen shown for a start: a failed one with no failure told is starting still.
export const screenOf = (start: DesktopStart): StartScreen =>
  start.failure === null && start.phase === 'failed' ? 'starting' : START_SCREEN[start.phase];

// The words of the screen that waits for a start: the keychain's while it waits for it, else the start's.
export const waitingWordsOf = (start: DesktopStart): WaitingWords =>
  WAITING_WORDS[screenOf(start) === 'waitingKeychain' ? 'waitingKeychain' : 'starting'];

// Copy the details: what failed, its first line, the copy's path and the version, one a line.
export const detailsOf = (
  t: TFunction<'desktopStart'>,
  failure: StartFailure,
  version: string,
): string =>
  [
    t('failed.details.kind', { kind: failure.kind }),
    t('failed.details.firstLine', { firstLine: failure.firstLine }),
    copyLineOf(t, failure.backup),
    t('failed.details.version', { version }),
  ].join('\n');

const copyLineOf = (t: TFunction<'desktopStart'>, backup: string | null): string =>
  backup === null ? t('failed.details.noCopy') : t('failed.details.copy', { path: backup });

// Copy the details of a refused sign-in: what failed — the sign-in —, the
// first line of the refusal, the version, one a line.
export const signInDetailsOf = (
  t: TFunction<'desktopStart'>,
  refusal: string,
  version: string,
): string =>
  [
    t('signInRefused.details.kind'),
    t('failed.details.firstLine', { firstLine: refusal }),
    t('failed.details.version', { version }),
  ].join('\n');
