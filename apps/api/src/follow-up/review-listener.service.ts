import { Injectable, Logger } from '@nestjs/common';
import type { CodeHost } from '../connectors/code-hosts/code-host.port';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import type { WalkedRepository } from '../work/pull-request-sync/pull-request-sync-internal.interface';
import { VendorFailureUtils } from '../connectors/utils/vendor-failure.utils';
import { ACCOUNT_TTL_MS, REVIEW_LISTENER } from './follow-up.constants';
import type { ReviewTarget } from './follow-up.interface';
import type { ReviewOutcome } from './follow-up.types';
import { ReviewCommentsUtils } from './utils/review-comments.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { TtlCacheUtils } from '../common/utils/ttl-cache.utils';
import type { TtlEntry } from '../common/common.interface';

// The review listener, a step of the pull request watch (D192): on a repository the watch read, the
// new comments on the open pull requests of the tickets it listens to. One by someone other than the
// member gives the resolver that holds the ticket a review session right away, instead of at its next
// scheduled one: it evaluates the comments, fixes what it can, and asks the human for the rest.
@Injectable()
export class ReviewListenerService {
  private readonly logger = new Logger('ReviewListenerService');
  // The code host's accounts of each member's credential, by member and code host.
  private readonly accounts = new Map<string, TtlEntry<Promise<string[]>>>();

  // What the new comments on a pull request do before their cursor is kept: the member's replies
  // nothing, a review a session.
  private readonly outcomes: Record<
    ReviewOutcome,
    (target: ReviewTarget, reviews: number) => Promise<void>
  > = {
    replies: () => Promise.resolve(),
    reviews: (target, reviews) => this.queueReview(target, reviews),
  };

  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly queue: RunQueueService,
    private readonly comments: ReviewCommentsUtils,
    private readonly failures: VendorFailureUtils,
    private readonly caches: TtlCacheUtils,
  ) {}

  // The owner's account is read once for the repository, when a ticket of it is listened to; a
  // ticket that fails alone is logged and skipped, and the others are listened to.
  async listenToRepository({ owner, host, repo, open, tickets }: WalkedRepository): Promise<void> {
    const listened = this.comments.listenedOf(tickets, open);
    const ownIds = listened.length > 0 ? await this.ownAccountIds(owner, host) : [];
    for (const { ticket, pullRequest } of listened) {
      await this.failures.isolate({
        work: () =>
          this.listenTo({
            host,
            repo,
            ticket,
            pullRequest,
            developerIds: ownIds.concat(pullRequest.authorIds),
          }),
        skipped: (cause) => this.logger.warn(`${REVIEW_LISTENER}: ${ticket.key}: ${cause}`),
      });
    }
  }

  // The comments after the newest handled — by the resolver, or by a session started for it —, in
  // the code host's order of its cursors. The newest one's cursor is kept, whether it was a review, the
  // member's reply or one the code host's read does not hear (D212).
  private async listenTo(target: ReviewTarget): Promise<void> {
    const { host, repo, ticket, pullRequest, developerIds } = target;
    const after = host.newestCursor([ticket.lastCommentSeen, ticket.reviewCommentCursor]);
    const { comments, newest } = await host.listComments(ticket.owner, {
      repo,
      id: pullRequest.id,
      after,
    });
    if (newest === null) return;
    const reviews = this.comments.toReview({ comments, developerIds });
    await this.outcomes[this.comments.outcomeOf(reviews)](target, reviews.length);
    await this.tickets.setReviewCommentCursor(ticket.owner, ticket.id, newest);
  }

  // The review already queued of the ticket, if any, takes them: it reads them when it starts (D60).
  private async queueReview({ ticket, pullRequest }: ReviewTarget, reviews: number): Promise<void> {
    await this.queue.enqueueFollowUp(ticket, 'schedule');
    this.logger.log(
      `${ticket.key}: ${reviews} new comments on PR #${pullRequest.id}, review session queued`,
    );
  }

  // The account of the owner's code host token, when the token may read it: their comments are
  // replies. The PR author is enough otherwise, and a reading that failed is asked again at the next
  // repository listened to.
  private ownAccountIds(owner: OwnerRef, host: CodeHost): Promise<string[]> {
    return this.caches.keptOnSuccess(
      this.accounts,
      `${owner.memberId}:${host.connectorKey}`,
      { read: () => host.currentAccountIds(owner), failed: [] },
      { ttlMs: ACCOUNT_TTL_MS },
    );
  }
}
