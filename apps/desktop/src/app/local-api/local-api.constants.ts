import { HEALTH_PATH } from '@tillerly/contracts/health/health.constants';
import { API_PREFIX } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { DesktopStartPhase } from '../../bridge/bridge.types';
import type { LocalApiPhase, LocalApiStep, LocalSignInPhase } from './local-api.types';

// What the person asks of a start that failed, as a refusal names it when it did not fail.
export const TRY_AGAIN = 'Try again';
export const SHOW_COPY = 'Show the copy';

// How often its state is read, by the phase it is in: each read starts a Node, so often only while it
// starts — a migration may take minutes —, then seldom, to see it fail or restart.
export const LOCAL_API_READ_EVERY_MS: Readonly<Record<LocalApiPhase, number>> = {
  reading: 1_000,
  installing: 1_000,
  starting: 1_000,
  ready: 15_000,
  failed: 5_000,
  waiting_keychain: 2_000,
};

// The start of this machine's API as a state machine: reading → [installing] → starting
// [⇄ waiting_keychain] → ready | failed, and Try again failed → starting; each phase and the phases it
// may move to. A read that says the same keeps the phase. A ready API that stops answering starts
// again; one stopped is installed again; a start waiting for the keychain goes on once it is unlocked.
export const LOCAL_API_MOVES: Readonly<Record<LocalApiPhase, readonly LocalApiPhase[]>> = {
  reading: ['reading', 'installing', 'starting', 'waiting_keychain', 'ready', 'failed'],
  installing: ['installing', 'starting', 'waiting_keychain', 'ready', 'failed'],
  starting: ['installing', 'starting', 'waiting_keychain', 'ready', 'failed'],
  waiting_keychain: ['starting', 'waiting_keychain', 'ready', 'failed'],
  ready: ['installing', 'starting', 'ready', 'failed'],
  failed: ['starting', 'failed'],
};

// What each step of a read leads to: the phase it puts the start in.
export const STEP_PHASES: Readonly<Record<LocalApiStep, LocalApiPhase>> = {
  install: 'installing',
  restart: 'starting',
  wait: 'starting',
  keychain: 'waiting_keychain',
  ready: 'ready',
  failed: 'failed',
};

// What a failed start says when the system refused its service and said nothing.
export const STEP_REFUSED = 'The system did not take the service that starts Tillerly';

// The local sign-in as a state machine (D185): waiting for this
// machine's API and no token held, signing in, signed in — or a token kept by an earlier start —, or
// refused: Try again signs in again; a token forgotten (a 401, a sign-out) waits again. Each phase and
// the phases it may move to.
export const SIGN_IN_MOVES: Readonly<Record<LocalSignInPhase, readonly LocalSignInPhase[]>> = {
  waiting: ['signing_in', 'signed_in'],
  signing_in: ['signed_in', 'refused'],
  signed_in: ['waiting'],
  refused: ['signing_in', 'waiting'],
};

// What the window is told of this machine's API once it is ready, by where the sign-in is: it
// waits while the main process signs the person in — the window never draws the sign-in page on this
// machine —, and a refusal is a screen of its own. Any other phase of the API is told as it is.
export const READY_SHOWN_AS: Readonly<Record<LocalSignInPhase, DesktopStartPhase>> = {
  waiting: 'starting',
  signing_in: 'starting',
  signed_in: 'ready',
  refused: 'sign_in_refused',
};

// The only URL this machine's API may have: the loopback, http, a port. The local secret
// goes there — another host is refused before anything is sent.
export const LOOPBACK_API_URL = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;

// What the application asks of the API before it signs in: its health (D125), answered 200 once it
// takes requests; the local sign-in (D185, LOCAL_SIGN_IN_ROUTE) answers 204 with its token. Both
// the API's routes (D200).
export const API_HEALTH_PATH = `/${API_PREFIX}/${HEALTH_PATH}`;
export const HEALTHY_STATUS = 200;
export const SIGNED_IN_STATUS = 204;

// The end-to-end tests' keychain: a JSON file of the items by their account, which the
// local stack names; honoured only by an application not installed (LocalSecretChoiceUtils).
export const TEST_KEYCHAIN_VARIABLE = 'TILLERLY_TEST_KEYCHAIN';
