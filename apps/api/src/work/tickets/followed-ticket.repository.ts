import type { RepositoryOnHost } from '../../connectors/code-hosts/code-hosts.interface';
import type {
  FollowedTicket,
  HeadCommitUpdate,
  PullRequestFacts,
  SyncedTicketRef,
  TicketRecord,
  TicketRef,
  WaitingTicket,
} from '../work.interface';
import type { TenantRef } from '../../tenancy/tenancy.interface';

// The tickets followed on the code host and on their tracker: what the pull request watch (its pull
// request sync and its review listener) and the answer listener read and write of them, and the
// pull requests the resolvers' tickets track. The same table as TicketRepository's, the loops'
// share of it.
export abstract class FollowedTicketRepository {
  // The open tickets with a branch in a code host repository, on any member's project of it (D48): a
  // branch is one open ticket's in the organization (D136), and so its pull request.
  abstract openWithBranches(
    tenant: TenantRef,
    repository: RepositoryOnHost,
  ): Promise<TicketRecord[]>;

  // The organizations with tickets the watch follows, waiting for answers: each loop runs in these
  // only.
  abstract tenantsToSync(): Promise<TenantRef[]>;

  abstract tenantsWaitingForAnswers(): Promise<TenantRef[]>;

  // The tickets whose pull request the watch follows (PULL_REQUEST_FOLLOWED, and those waiting
  // for their member whose pull request is known, D210), in a repository of the code host, each saying
  // whether its project's comments are followed (D192).
  abstract toSync(tenant: TenantRef): Promise<FollowedTicket[]>;

  // The ticket of a key in the organization (D61) while it is open, whatever its status, on a project
  // of a code host: what a cancel reads the pull request of. None, or one.
  abstract openOfKey(tenant: TenantRef, ref: TicketRef): Promise<FollowedTicket[]>;

  // The tickets whose comments on their tracker are followed (FOLLOWED_ON_TRACKER: waiting for a
  // human, or with their pull request open), on the projects that follow comments, each with its
  // project's tracker.
  abstract waitingForAnswers(tenant: TenantRef): Promise<WaitingTicket[]>;

  // What its pull request on the code host makes of a ticket, in the lifecycle and the status the
  // sync read: the number of tickets written, 0 when it was cancelled, claimed again or moved on
  // meanwhile.
  abstract recordPullRequest(
    tenant: TenantRef,
    ticket: SyncedTicketRef,
    facts: PullRequestFacts,
  ): Promise<number>;

  // Records the head commit of the ticket's pull request, in the lifecycle the sync read, and
  // announces it only when it moved.
  abstract setHeadCommit(tenant: TenantRef, update: HeadCommitUpdate): Promise<void>;

  // The cursor of the newest comment a review session was started for.
  abstract setReviewCommentCursor(tenant: TenantRef, id: string, cursor: string): Promise<void>;
}
