import type { z } from 'zod';
import type {
  pairingCodeParamsSchema,
  pairRunnerBodySchema,
  myRunnerViewSchema,
  pairingRequestViewSchema,
  runnerPresenceSchema,
  runnerViewSchema,
  runnerAnswerSchema,
  memberRunnerViewSchema,
  runnerOnAnotherMachineAnswerSchema,
} from './runners.validators';
import type { HarnessRequest } from '@tillerly/runner/protocol/runners/runners.types';

export type PairRunnerBody = z.infer<typeof pairRunnerBodySchema>;

// What the dashboard sends to pair a Runner: `replace` may be left out (false).
export type PairRunnerInput = z.input<typeof pairRunnerBodySchema>;

export type RunnerOnAnotherMachineAnswer = z.infer<typeof runnerOnAnotherMachineAnswerSchema>;

// What an approval of an open code came to: the Runner made, or another machine of the
// person's still paired (runners_one_paired_per_user).
export type ApprovalOutcome = 'approved' | 'another_paired';
export type PairingCodeParams = z.infer<typeof pairingCodeParamsSchema>;

// Where a person's Runner is, for the reason a session of theirs waits: connecting while it is
// paired, never seen and within RUNNER_CONNECTING_MS of its pairing.
export type RunnerState = 'not_paired' | 'connecting' | 'offline' | 'connected';

// Where a member's Runner is while a session of theirs waits for it.
export type RunnerAwayState = Exclude<RunnerState, 'connected'>;

// What a member's Runner can be asked to do now: of its harnesses, list its repositories folder
// (D85), list its worktrees again or delete one (D84).
export type RunnerRequest = HarnessRequest | 'scan' | 'worktrees' | 'removeWorktree';

// Where a pairing a Runner asks about is: not approved yet, or approved and its token to claim.
export type PairingState = 'pending' | 'approved';

// The Runners of an organization's members, by member id: a member with none paired is not there.
export type RunnersByMember = ReadonlyMap<string, MemberRunnerView>;

export type MyRunnerView = z.infer<typeof myRunnerViewSchema>;

export type PairingRequestView = z.infer<typeof pairingRequestViewSchema>;

export type RunnerView = z.infer<typeof runnerViewSchema>;

// A paired Runner's state as Settings › Runner and the sidebar say it.
export type RunnerPresence = z.infer<typeof runnerPresenceSchema>;

export type RunnerAnswer = z.infer<typeof runnerAnswerSchema>;

export type MemberRunnerView = z.infer<typeof memberRunnerViewSchema>;
