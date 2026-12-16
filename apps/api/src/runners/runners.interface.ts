import type {
  PairingState,
  RunnerAnswer,
  RunnerPresence,
  RunnerRequest,
  RunnerState,
  RunnerWaitState,
  RunnerStreamPhase,
} from './runners.types';
import type { RunnerCapability } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// The Runner a request comes from, which its token named: its person (D175), and its machine's
// name, what its reports of the harnesses were checked on.
export interface PairedRunnerRef {
  runnerId: string;
  userId: string;
  name: string;
}

// What the dashboard asks a person's Runner to do now, on its stream:
// check its harnesses, read the plan usage, list the folder, list its worktrees or delete one — and the
// tenant whose page asked it: a scan and the worktrees' listing are reported with it.
export interface RunnerAskInput {
  userId: string;
  tenantId: string;
  request: RunnerRequest;
  // The worktree a deletion names, by the id the Runner listed it with; none for any other ask.
  worktree: string | null;
}

// An ask, with when it was asked by the API's clock: its answer carries it back.
export interface RunnerAsk extends RunnerAskInput {
  askedAt: Date;
}

// A request of the Runner, once its token was looked up (@CurrentRunnerOf()).
export interface RunnerHolder {
  runner?: PairedRunnerRef;
}

// A paired Runner not revoked, as the repository reads it.
export interface RunnerRecord {
  id: string;
  userId: string;
  name: string;
  pairedAt: Date;
  lastSeenAt: Date | null;
  version: string | null;
  // The version of the channel its last hello spoke: null before its first hello.
  protocolVersion: number | null;
}

// What Settings › This machine says of a person's Runner beside its row: whether it is connected now, the
// sessions running on it, and whether its last hello was refused for its wire.
export interface RunnerViewFacts {
  online: boolean;
  state: RunnerPresence;
  runningSessions: number;
  outdated: boolean;
}

// What a Runner's hello says of itself (D117, D137): its package's version (null from a Runner
// older than 8f-1), the version of the channel it speaks, and its capabilities (none from a Runner
// before D137).
export interface RunnerVersions {
  version: string | null;
  protocolVersion: number;
  capabilities: readonly RunnerCapability[];
}

// A token looked up: its Runner, and whether it was revoked.
export interface RunnerOfToken {
  runner: PairedRunnerRef;
  revokedAt: Date | null;
}

// A code as the Runner prints it, and the characters it is kept by (hashed).
export interface IssuedPairingCode {
  code: string;
  characters: string;
}

// A Runner's request to be paired, its code and its secret hashed (D75).
export interface NewPairingRequest {
  name: string;
  codeHash: string;
  secretHash: string;
  at: Date;
  expiresAt: Date;
}

// A pairing a code finds while it is open: not approved, not expired.
export interface OpenPairing {
  id: string;
  name: string;
  askedAt: Date;
}

// A person's approval of an open pairing, which makes it their Runner.
export interface PairingApproval {
  pairing: OpenPairing;
  userId: string;
  at: Date;
}

// The Runner of another machine of the person's, which a pairing without `replace` is refused for:
// its machine, when it was last seen, and the sessions running on it.
export interface AnotherMachine {
  machine: string;
  lastSeenAt: Date | null;
  runningSessions: number;
}

// The Runner of a person who is a member of a tenant (Settings › Teams): by their member.
export interface MemberRunnerRecord {
  memberId: string;
  runner: RunnerRecord;
}

// A Runner asking about its pairing, which the asking keeps valid until expiresAt.
export interface PairingRenewal {
  secretHash: string;
  at: Date;
  expiresAt: Date;
}

// What the asking finds: the pairing, and the Runner its approval made once approved.
export interface PairingClaim {
  pairingId: string;
  state: PairingState;
  runner: PairedRunnerRef | null;
}

// The token a Runner claims, for the Runner its member's approval made: given once.
export interface TokenIssue {
  runnerId: string;
  tokenHash: string;
}

// Why a member's session waits for their person's Runner, by its state, or for their pause to end.
export interface RunnerWaitFacts {
  paused: boolean;
  state: RunnerState;
  memberName: string;
  machine: string;
}

// Why a member's session waits for their Runner: their pause, or where the Runner is, which a reading
// of the waits counts by (D150), and the reason as the human must fix it, naming the member.
export interface RunnerWait {
  state: RunnerWaitState;
  reason: string;
}

// How long the API waits at its start for a Runner to come back: at least the grace, at most what is
// left of the tolerance since it was last seen.
export interface StartWait {
  graceMs: number;
  toleranceMs: number;
}

// When a paired Runner was paired and last seen (null: never yet).
export interface RunnerSighting {
  pairedAt: Date;
  lastSeenAt: Date | null;
}

// What a person's Runner state is read from: their Runner paired, if one is, whether it is
// connected now, and the instant it is read at.
export interface RunnerPresenceFacts {
  runner: RunnerSighting | null;
  connected: boolean;
  now: Date;
}

// What tells whether the Runner answered what it was last asked, all by the API's clock: the last
// ask (null: none), the ask the last answer followed, when that answer arrived, and now.
// What an answer of the Runner leaves answered: the last ask, the ask answered already, and the ask the
// answer says it follows.
export interface AnsweredAskFacts {
  askedAt: Date | null;
  answeredAskAt: Date | null;
  reportedAskAt: Date | null;
}

// The three dates of an ask of the Runner, by the API's clock (D194): when it was last asked, which
// ask its last answer followed, and when that answer came. Each registry keeps them beside its result;
// RunnerAnswerUtils moves them.
export interface RunnerAskTimes {
  askedAt: Date | null;
  answeredAskAt: Date | null;
  answeredAt: Date | null;
}

// A rule of RunnerAnswerUtils, on the same times in milliseconds (a missing one is -Infinity, before
// any other): the first that holds says the answer.
export interface RunnerAnswerRule {
  holds: (times: RunnerAnswerTimes) => boolean;
  answer: RunnerAnswer;
}

export interface RunnerAnswerTimes {
  asked: number;
  answeredAsk: number;
  answered: number;
  now: number;
}

// A write that may revoke a person's Runner, and how many it revoked: a first pairing revokes none.
export interface RunnerRevocation {
  userId: string;
  count: number;
}

// What the API writes on a Runner's stream: a named event with its JSON data, or a comment (the
// keep-alive). The shape of Nest's MessageEvent.
export interface RunnerStreamEvent {
  type?: string;
  data?: object;
  comment?: string;
}

// A move of a Runner's stream (D194): the phase it is taken from, and the phase it takes.
export interface RunnerStreamTransition {
  from: RunnerStreamPhase;
  to: RunnerStreamPhase;
}
