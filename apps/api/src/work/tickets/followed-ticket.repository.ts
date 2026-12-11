import type { RepositoryOnHost } from '../../connectors/code-hosts/code-hosts.interface';
import type {
  FollowedTicket,
  HeadCommitUpdate,
  PullRequestFacts,
  SyncedTicketRef,
  TicketRecord,
  TicketRef,
  TicketSessions,
} from '../work.interface';
import type { TenantRef } from '../../tenancy/tenancy.interface';

// The tickets followed on the code host and on their tracker: what the pull request sync, the review
// listener and the answer listener read and write of them, and the pull requests the resolvers' tickets
// track. The same table as TicketRepository's, the loops' share of it.
export abstract class FollowedTicketRepository {
  // The open tickets with a branch in a code host repository, on any member's project of it (D48): a
  // branch is one open ticket's in the organization (D136), and so its pull request.
  abstract openWithBranches(
    tenant: TenantRef,
    repository: RepositoryOnHost,
  ): Promise<TicketRecord[]>;

  // The organizations with tickets to sync, to review, waiting for answers: each loop runs in these
  // only.
  abstract tenantsToSync(): Promise<TenantRef[]>;

  abstract tenantsToReview(): Promise<TenantRef[]>;

  abstract tenantsWaitingForAnswers(): Promise<TenantRef[]>;

  // The tickets whose pull request the sync follows: pushed, or open, in a repository of the code host.
  abstract toSync(tenant: TenantRef): Promise<FollowedTicket[]>;

  // The ticket of a key in the organization (D61) when the sync follows it: none, or one.
  abstract toSyncOfKey(tenant: TenantRef, ref: TicketRef): Promise<FollowedTicket[]>;

  // The open pull requests the review listener follows, on the projects that follow comments.
  abstract toReview(tenant: TenantRef): Promise<FollowedTicket[]>;

  // The tickets whose comments on their tracker are followed (FOLLOWED_ON_TRACKER: waiting for a
  // human, or with their pull request open), on the projects that follow comments.
  abstract waitingForAnswers(tenant: TenantRef): Promise<TicketSessions[]>;

  // What its pull request on the code host makes of a ticket, in the lifecycle and the status the
  // sync read.
  abstract recordPullRequest(
    tenant: TenantRef,
    ticket: SyncedTicketRef,
    facts: PullRequestFacts,
  ): Promise<void>;

  // Records the head commit of the ticket's pull request, in the lifecycle the sync read, and
  // announces it only when it moved.
  abstract setHeadCommit(tenant: TenantRef, update: HeadCommitUpdate): Promise<void>;

  // The cursor of the newest comment a review session was started for.
  abstract setReviewCommentCursor(tenant: TenantRef, id: string, cursor: string): Promise<void>;
}
