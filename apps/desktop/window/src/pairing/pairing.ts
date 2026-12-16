import type { AppPhase, PairingNotice } from '@desktop/app/runner-app.types';

// What Pair this machine shows and offers (D180): the form, or the code while the app pairs, and
// the action each line of the pairing offers — Open Tillerly to sign in, Try again —, and its call.
//
// The part of the pairing the window shows: the form, or the code while the app pairs.
export type PairingPart = 'form' | 'waiting';

export const PAIRING_PART: Readonly<Record<AppPhase, PairingPart>> = {
  online: 'form',
  connecting: 'form',
  offline: 'form',
  not_paired: 'form',
  revoked: 'form',
  stopped: 'form',
  starting: 'form',
  stopping: 'form',
  restarting: 'form',
  saving: 'form',
  pairing: 'waiting',
  unpairing: 'form',
  getting_ready: 'form',
  failed: 'form',
};

// What each line of the pairing offers (D180): Open Tillerly to sign in, Try again after a No or a
// refusal, nothing while it pairs.
export type NoticeAction = 'open_tillerly' | 'try_again';

export const NOTICE_ACTION: Readonly<Record<PairingNotice, NoticeAction | null>> = {
  sign_in: 'open_tillerly',
  pairing: null,
  declined: 'try_again',
  refused: 'try_again',
};

// What each action asks of the main process.
export const NOTICE_CALL: Readonly<Record<NoticeAction, () => Promise<void>>> = {
  open_tillerly: () => window.runnerApp.act('open_tillerly'),
  try_again: () => window.runnerApp.approveAgain(),
};

// The button's label of each action.
export const NOTICE_LABEL = {
  open_tillerly: 'window.pairing.openTillerly',
  try_again: 'window.pairing.tryAgain',
} as const satisfies Readonly<Record<NoticeAction, string>>;
