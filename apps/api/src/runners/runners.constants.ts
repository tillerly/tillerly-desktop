import { RUNNER_PROTOCOL_VERSION } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { MINUTE_MS } from '../common/common.constants';
import type { RunnerStreamEvent, RunnerStreamTransition } from './runners.interface';
import type {
  ApprovalOutcome,
  RunnerLinkPhase,
  RunnerStreamMove,
  RunnerStreamPhase,
} from './runners.types';
// Crockford's base32: no I, L, O or U, so that a code read aloud or copied by hand is read once.
export const PAIRING_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

// A code is 8 characters, all of them secret (40 bits), shown in two groups: K7QM-3XWD.
export const PAIRING_CODE_LENGTH = 8;
export const PAIRING_CODE_GROUP = 4;
export const PAIRING_CODE_SEPARATOR = '-';
// A code as it is kept: its characters, without the separator.
export const PAIRING_CODE = new RegExp(`^[${PAIRING_CODE_ALPHABET}]{${PAIRING_CODE_LENGTH}}$`);

// What a code typed is read without: spaces and its separator, wherever they are (readCode, and the
// dashboard's isWholeCode).
export const PAIRING_CODE_IGNORED = new RegExp(`[\\s${PAIRING_CODE_SEPARATOR}]`, 'g');

// What a code is read as when typed: case aside, the letters Crockford's base32 reads as digits.
export const PAIRING_CODE_LOOKALIKES: Readonly<Record<string, string>> = { O: '0', I: '1', L: '1' };

// Where the dashboard pairs a Runner, and the query parameter its link fills the code with: the link
// the Runner prints is built by the API, and the page reads it.
export const RUNNER_SETTINGS_PATH = '/settings/runner';
export const PAIRING_CODE_PARAM = 'code';

// While a Runner is connected, when it was last seen is written this often: never at every
// request, and a restart of the API still knows how long ago it was.
export const RUNNER_SEEN_EVERY_MS = MINUTE_MS;

// A Runner connecting: paired and never seen, it is connecting for this long after its pairing,
// then offline. The waiting sessions' alert and Settings › This machine read the one rule
// (RunnerWaitUtils.stateOf); the dashboard imports the window, never restates it.
export const RUNNER_CONNECTING_MS = MINUTE_MS;

// How long a page waits for the Runner's answer to what it was asked, by the API's clock: a check runs
// `claude mcp list`, which asks every server (about 10 s); a scan reads git in every clone.
export const RUNNER_ANSWER_WAIT_MS = MINUTE_MS;

// The first version of the channel whose Runners take every job of this API or refuse it by its run
// (D137): the Runners before it — 0.1.0 and 0.2.0, version 1 — would fail every resolver's job,
// so it is accepted alone.
export const FIRST_INDEPENDENT_RUNNER_PROTOCOL = 2;

// The oldest version of the channel a Runner may speak (D117, D137): the current one and the one
// before, so that a member who has not updated keeps working across one release of the API — never
// older than FIRST_INDEPENDENT_RUNNER_PROTOCOL. An older Runner is refused RUNNER_TOO_OLD at its hello.
export const OLDEST_RUNNER_PROTOCOL = Math.max(
  RUNNER_PROTOCOL_VERSION - 1,
  FIRST_INDEPENDENT_RUNNER_PROTOCOL,
);

// A code that finds no open pairing (PairingCodeRefused): the refusal the dashboard tells apart by its
// code, as no Runner asking with it (D177: the dashboard imports no error class).
export const PAIRING_CODE_REFUSED = 'PAIRING_CODE_REFUSED';

// A pairing refused while another machine of the person's is paired and the approval did not ask to
// replace it (D175): the dashboard and Tillerly Desktop ask whether the sessions move here.
export const RUNNER_ON_ANOTHER_MACHINE = 'RUNNER_ON_ANOTHER_MACHINE';

// The partial unique index that keeps one Runner not revoked per person, hand-written in its
// migration: its collision is a pairing refused RUNNER_ON_ANOTHER_MACHINE.
export const ONE_PAIRED_PER_USER = 'runners_one_paired_per_user';

// An approval that made the person's Runner.
export const APPROVED: ApprovalOutcome = 'approved';

// What the API writes on a Runner's stream every RUNNER_KEEPALIVE_MS.
export const RUNNER_KEEPALIVE: RunnerStreamEvent = { comment: 'keepalive' };

// How a person's Runner's stream moves (D194): its hello received on a stream opened, then handled
// on a stream greeted. Any other move is refused.
export const RUNNER_STREAM_MOVES: Record<RunnerStreamMove, RunnerStreamTransition> = {
  greet: { from: 'open', to: 'greeted' },
  arrive: { from: 'greeted', to: 'arrived' },
};

// A stream that said hello: a cancel can be written to it.
export const RUNNER_GREETED: Record<RunnerStreamPhase, boolean> = {
  open: false,
  greeted: true,
  arrived: true,
};

// Whether a person's Runner is connected, by the phase of their link (D194): only once its hello is
// handled, its runs followed again — the one place the presence is read from.
export const RUNNER_CONNECTED: Record<RunnerLinkPhase, boolean> = {
  none: false,
  open: false,
  greeted: false,
  arrived: true,
};

// A person's Runner (D175): /api/runners/mine, read, approved by its pairing code and revoked.
export const RUNNERS_PATH = 'runners';
export const MY_RUNNER = 'mine';
