import type { PullRequestState } from '../connectors/code-hosts/code-hosts.types';
import type { CodeHostLocation, PullRequest } from '../connectors/code-hosts/code-hosts.interface';
import type { PageQuery } from '../common/common.types';
import type { TrackerSite } from '../connectors/trackers/trackers.interface';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { TicketPatch, TicketStatus } from './work.types';
import type { FoldedBuildState } from './builds/builds.types';
import type { OwnerChange, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// A ticket of the resolvers as stored.
export interface TicketRecord {
  id: string;
  // The member whose session claimed it (D19).
  owner: OwnerRef;
  projectId: string;
  key: string;
  slot: number;
  branch: string | null;
  pullRequestId: number | null;
  // The full hash of the commit at the head of its pull request.
  headCommit: string | null;
  status: TicketStatus;
  lastCommentSeen: string | null;
  reviewCommentCursor: string | null;
  // When it was last set needs_human; null in any other status.
  waitingSince: Date | null;
  notes: string | null;
  // When its lifecycle began: the claim that created it, or the one that took it again closed.
  claimedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// What says which ticket a resolver's session is on (SessionTicketUtils): those it worked on as they
// are now, and the one it followed up or was started for.
export interface SessionTicketFacts {
  worked: readonly Pick<TicketRecord, 'key' | 'status' | 'updatedAt'>[];
  startedFor: string | null;
}

// Since when a ticket waits for an answer, as a write of its status records it.
export interface TicketWaiting {
  waitingSince: Date | null;
}

// What an event of a ticket says about it.
export interface TicketEventFacts {
  id: string;
  tenantId: string;
  projectId: string;
  key: string;
  status: TicketStatus;
}

// The head commit the pull request sync read, for a ticket whose pull request is open.
// A ticket as a sync read it: what its writes are conditioned on, so that a sync in flight writes
// nothing on a ticket claimed again, cancelled or moved on meanwhile.
export interface SyncedTicketRef {
  id: string;
  claimedAt: Date;
  status: TicketStatus;
}

// What a pull request on the code host makes of its ticket.
export interface PullRequestFacts {
  pullRequestId: number;
  status: TicketStatus;
}

export interface HeadCommitUpdate extends Pick<SyncedTicketRef, 'id' | 'claimedAt'> {
  commit: string;
}

export interface TicketRunFacts {
  status: RunStatus;
  costUsd: number | null;
  durationMs: number | null;
  finishedAt: Date | null;
  queuedAt: Date;
  // The plan of the planned ticket the session was started for; null for any other session.
  planId: string | null;
}

interface FollowUpRef {
  id: string;
  status: RunStatus;
}

// A ticket with what its page shows: its project, the runs that worked on it, its last follow-up.
export interface TicketListing extends TicketRecord {
  summary: string | null;
  planId: string | null;
  projectName: string;
  codeHost: string | null;
  codeHostRepo: string | null;
  runs: TicketRunFacts[];
  lastFollowUp: FollowUpRef | null;
  // The builds of its head commit, folded.
  headBuild: FoldedBuildState;
}

// A ticket with every session on it: the ones that claimed it and the follow-ups.
// A session of a ticket: one that claimed it, or one following it up.
export interface TicketSession {
  status: RunStatus;
  queuedAt: Date;
  finishedAt: Date | null;
}

export interface TicketSessions extends TicketRecord {
  projectName: string;
  projectEnabled: boolean;
  codeHost: string | null;
  codeHostRepo: string | null;
  sessions: TicketSession[];
  // The builds of its head commit, folded.
  headBuild: FoldedBuildState;
}

// What decides whether the human can resume a ticket.
export interface ResumableFacts {
  status: TicketStatus;
  sessions: readonly RunStatus[];
  headBuild: FoldedBuildState;
}

export interface TicketFilter extends PageQuery {
  projectId?: string;
  slot?: number;
  status?: TicketStatus;
  open?: boolean;
}

export interface TicketRef {
  projectId: string;
  key: string;
}

export interface OwnTicketRef extends TicketRef {
  slot: number;
}

// Whether a member may start a ticket from the Builder: the ticket of its key in the organization, if
// any, and who starts it.
export interface TicketStartFacts {
  key: string;
  ticket: TicketRecord | null;
  starter: OwnerRef;
}

// Whether a resolver may be given a planned ticket: the ticket of its key in the organization, if any,
// and who asks, told who holds it.
export interface ImplementationStartFacts {
  key: string;
  ticket: TicketRecord | null;
  asker: TicketAsker;
}

// What says why a resolver's change of a ticket matched nothing: the ticket as it is now, if any.
export interface TicketHoldingFacts {
  key: string;
  ticket: TicketRecord | null;
  // The session that asked: told who holds the ticket when it is not them.
  holder: TicketHolder;
}

// Who asks for a ticket: a member, on one of their projects.
export interface TicketAsker {
  owner: OwnerRef;
  projectId: string;
}

// Who claims a ticket: a member's resolver of a slot, on one of the member's projects.
export interface TicketHolder extends TicketAsker {
  slot: number;
}

// How the resolver holding a ticket stands to who asked, told in a sentence.
export interface HolderRelation {
  applies: (ticket: TicketRecord, asker: TicketAsker) => boolean;
  sentence: (slot: number) => string;
}

export interface OwnTicketUpdate extends OwnTicketRef {
  runId: string;
  // The run's owner: the ticket is read and written in their organization.
  owner: OwnerRef;
  patch: TicketPatch;
}

export interface NewTicket extends TicketRef {
  owner: OwnerRef;
  slot: number;
  status: TicketStatus;
  summary?: string | null;
  pullRequestId?: number;
  // The ticket branch its session was given (D136): written by the API only, at the claim.
  branch?: string | null;
}

// The claim of a closed ticket by a resolver, with the summary its session knows (null: unknown,
// the stored one is kept).
export interface TicketReclaim extends OwnTicketRef {
  summary: string | null;
  // The ticket branch its session was given (D136): written by the API only.
  branch: string | null;
  // The owner of the run that claims it again: a closed ticket taken again is new work, theirs.
  owner: OwnerRef;
  // When the Builder ticket the claiming session works for was started: a ticket cancelled before
  // it is taken again; null (no new start from the Builder) takes none that was cancelled.
  builderStartedAt: Date | null;
}

export interface ClaimResult {
  claimed: boolean;
  // Who holds it, when it is not the claimer: "resolver 2", "resolver 1, on another repository",
  // "another member's resolver 1".
  heldBy?: string;
  ticket?: TicketRecord;
}

// The tickets of a resolver's project, as its get_state tool tells them.
export interface ResolverTickets {
  open: TicketRecord[];
  recentlyClosed: TicketRecord[];
}

// What a resolver's slot sees of its project: its own open tickets, the open ones other resolvers
// hold, and its own closed recently.
export interface ResolverState {
  own: TicketRecord[];
  otherResolvers: TicketRecord[];
  recentlyClosed: TicketRecord[];
}

// The ticket that tracks a pull request, by its key and the slot of its resolver.
export interface PullRequestTracker {
  ticketKey: string;
  resolver: number;
}

// An open pull request of an open ticket's branch, with that ticket (D136).
export interface ResolverPullRequest extends PullRequest {
  trackedBy: PullRequestTracker;
}

// A ticket the pull request watch follows on the code host (D192): its repository there, and what
// its sync and its review listener read.
export interface FollowedTicket extends TicketRecord, CodeHostLocation {
  // Its project as the review listener reads it (D192): whether it is enabled, present on its
  // member's machine, and has a resolver following its comments.
  projectEnabled: boolean;
  projectPresent: boolean;
  commentsFollowed: boolean;
}

// A ticket whose comments on its tracker are followed, with its project's tracker and site: what
// the answer listener reads the tracker with, in the query of the tickets (D192).
export interface WaitingTicket {
  ticket: TicketSessions;
  trackerSite: TrackerSite;
}

// What tells whether a resolver may close its ticket: the status it asks, and the pull request as
// the code host has it (none when there is no pull request to read).
export interface ClosureFacts {
  key: string;
  status: TicketStatus;
  pullRequestId: number | null;
  pullRequestState: PullRequestState | null;
}

// A resolver's update of its ticket, to check against the code host before it is written.
export interface ClosureCheck {
  tenant: TenantRef;
  projectId: string;
  key: string;
  status: TicketStatus;
}

// A plan's open resolvers' tickets moving with it to another member (Reassign, D59): each keeps its
// branch, its pull request and its head commit, and is held by the resolver given to it.
export interface TicketReassignment extends OwnerChange {
  // The new owner's resolver of each ticket, by the ticket's id.
  slots: ReadonlyMap<string, number>;
}
