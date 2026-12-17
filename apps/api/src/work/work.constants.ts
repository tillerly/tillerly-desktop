import type { PullRequestState } from '../connectors/code-hosts/code-hosts.types';
import type { ActorType } from '../actors/actors.types';
import type { FollowUpKind, TicketStatus } from './work.types';
import type { FoldedBuildState } from './builds/builds.types';
import type { PlanTicketType } from '../plans/plans.types';
import { DAY_MS } from '../common/common.constants';

// A ticket whose pull request is open: its reviews, its builds and its tracker are followed in it.
export const PULL_REQUEST_OPEN: TicketStatus = 'pr_open';

// The tickets whose pull request the pull request watch follows (D192): pushed, their pull request
// not found yet, and open. One waiting for its member is followed too, once its pull request is known,
// for its end alone (TO_SYNC, D210).
export const PULL_REQUEST_FOLLOWED: readonly TicketStatus[] = ['pushed', PULL_REQUEST_OPEN];

// A ticket waiting for its member: a session of its resolver stopped on questions, or failed (D159).
export const WAITING_FOR_MEMBER: TicketStatus = 'needs_human';

// A merged, declined or cancelled ticket is done: a resolver may claim it again if it comes back to
// To Do, or, cancelled, when it is started again from the Builder.
export const CLOSED_TICKET_STATUSES: readonly TicketStatus[] = ['merged', 'declined', 'cancelled'];

// What only a new start from the Builder leaves (reclaimClosed): a ticket cancelled from the Builder
// keeps its status whatever a session or a sync of its pull request writes after the cancel, and no
// session claims it but one of a Builder ticket started after the cancel.
export const KEPT_STATUSES: readonly TicketStatus[] = ['cancelled'];

// What a cancel from the Builder leaves as it is: a merge, which was the work's end, and a cancel. A
// declined pull request becomes cancelled, so that no session reopens the ticket (KEPT_STATUSES).
export const CANCEL_SPARED_STATUSES: readonly TicketStatus[] = ['merged', 'cancelled'];

// The closed statuses any resolver's claim takes again, when the ticket comes back to To Do.
export const REOPENED_STATUSES: readonly TicketStatus[] = ['merged', 'declined'];

// No start from the Builder: before every cancel, so that it takes no cancelled ticket again.
export const NO_START = new Date(0);

// The prefix of a new ticket branch (D136), by the type of the ticket it is started for: fix/ for a
// bug, feat/ for a story or a task.
export const NEW_BRANCH_PREFIXES: Readonly<Record<PlanTicketType, string>> = {
  bug: 'fix',
  story: 'feat',
  task: 'feat',
};

// The prefix of a new branch for a session that knows no type of its ticket: a review, a fix of the
// build — which work on the branch their ticket has.
export const UNTYPED_BRANCH_PREFIX = 'fix';

// A follow-up of a ticket whose status needs no resumption, by the folded state of its head
// commit's builds: a red build is fixed, anything else has its pull request's comments read.
const FOLLOW_UP_BY_BUILD: Record<FoldedBuildState, FollowUpKind> = {
  failed: 'fix_build',
  passed: 'review',
  running: 'review',
  waiting: 'review',
};

// A follow-up of a ticket waiting for a human: a red build of its pull request is fixed first —
// else nothing could fix it while the ticket waits —, anything else resumes it.
const WAITING_FOLLOW_UP_BY_BUILD: Record<FoldedBuildState, FollowUpKind> = {
  failed: 'fix_build',
  passed: 'resume',
  running: 'resume',
  waiting: 'resume',
};

// What a follow-up session of a ticket is, by its status and the folded state of its head commit's
// builds: the run planner prepares it so, Resume names what it starts by it, and the badge of a
// follow-up queued or running says it. A ticket left in progress is resumed; one waiting for a
// human too, unless its build is red (WAITING_FOLLOW_UP_BY_BUILD); on any other, the build decides
// (FOLLOW_UP_BY_BUILD).
export const FOLLOW_UP_BY_STATUS: Record<
  TicketStatus,
  (headBuild: FoldedBuildState) => FollowUpKind
> = {
  in_progress: () => 'resume',
  needs_human: (headBuild) => WAITING_FOLLOW_UP_BY_BUILD[headBuild],
  pr_open: (headBuild) => FOLLOW_UP_BY_BUILD[headBuild],
  pushed: (headBuild) => FOLLOW_UP_BY_BUILD[headBuild],
  merged: (headBuild) => FOLLOW_UP_BY_BUILD[headBuild],
  declined: (headBuild) => FOLLOW_UP_BY_BUILD[headBuild],
  cancelled: (headBuild) => FOLLOW_UP_BY_BUILD[headBuild],
};

// Whether the human may resume a ticket in this status: waiting for a human, left in progress, or
// with its pull request open — Fix the build on a red build, Read the comments otherwise, the
// member's own included, which start nothing by themselves (D81).
export const RESUMABLE_BY_STATUS: Record<TicketStatus, boolean> = {
  in_progress: true,
  needs_human: true,
  pr_open: true,
  pushed: false,
  merged: false,
  declined: false,
  cancelled: false,
};

// The tickets whose comments on their tracker the answer listener reads: one whose pull request is
// open (the member's and the team's requests and decisions, D82). One waiting for a human is
// answered in Work, and that answer resumes it (D159): nothing written on its tracker resumes it.
export const FOLLOWED_ON_TRACKER: readonly TicketStatus[] = [PULL_REQUEST_OPEN];

// Whether a ticket in this status waits for an answer on its ticket: the write that sets it records
// when it started waiting, and any other status clears it (TicketWaitingUtils).
export const WAITS_FOR_AN_ANSWER: Record<TicketStatus, boolean> = {
  needs_human: true,
  in_progress: false,
  pushed: false,
  pr_open: false,
  merged: false,
  declined: false,
  cancelled: false,
};

// How long a closed ticket stays in a resolver's state.
export const RECENTLY_CLOSED_MS = 14 * DAY_MS;

// The actor whose human action asks to groom and start the ticket it filed.
export const TRIAGE_ACTOR: ActorType = 'triage';

// The actor whose human actions on a ticket end with it, when the ticket is cancelled.
export const RESOLVER_ACTOR: ActorType = 'resolver';

// What a pull request that is no longer open makes of its ticket: closed unmerged is declined.
export const CLOSED_PULL_REQUEST_STATES: Partial<Record<PullRequestState, TicketStatus>> = {
  merged: 'merged',
  closed: 'declined',
};
