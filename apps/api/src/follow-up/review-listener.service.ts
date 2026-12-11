import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PeriodicJob } from '../common/periodic-job';
import type { CodeHost } from '../connectors/code-hosts/code-host.port';
import type { CodeHostGroup } from '../connectors/code-hosts/code-hosts.interface';
import { CodeHostsService } from '../connectors/code-hosts/code-hosts.service';
import { RepositoryGroupsUtils } from '../connectors/code-hosts/utils/repository-groups.utils';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { ACCOUNT_TTL_MS, FOLLOW_UP_LISTEN_MS } from './follow-up.constants';
import type { FollowedTicket } from '../work/work.interface';
import type { OpenOnRepository, ReviewTarget } from './follow-up.interface';
import { CodeHostFailureUtils } from '../work/pull-request-sync/utils/code-host-failure.utils';
import { ReviewCommentsUtils } from './utils/review-comments.utils';
import { OwnerUtils } from '../tenancy/utils/owner.utils';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { TenantLoopUtils } from '../tenancy/utils/tenant-loop.utils';
import { TtlCacheUtils } from '../common/utils/ttl-cache.utils';
import type { TtlEntry } from '../common/common.interface';

// Listens to the open pull requests of the resolvers' tickets: when someone comments, the resolver
// that holds the ticket gets a review session right away, instead of at its next scheduled one. It
// evaluates the comments, fixes what it can, and asks the human for the rest.
@Injectable()
export class ReviewListenerService extends PeriodicJob {
  private readonly logger = new Logger('ReviewListenerService');
  // The code host's accounts of each member's credential, by member and code host.
  private readonly accounts = new Map<string, TtlEntry<Promise<string[]>>>();

  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly codeHosts: CodeHostsService,
    private readonly queue: RunQueueService,
    private readonly comments: ReviewCommentsUtils,
    private readonly failures: CodeHostFailureUtils,
    private readonly owners: OwnerUtils,
    private readonly tenants: TenantLoopUtils,
    private readonly caches: TtlCacheUtils,
    private readonly repositories: RepositoryGroupsUtils,
  ) {
    super();
  }

  @Interval('review-listener', FOLLOW_UP_LISTEN_MS)
  listen(): Promise<void> {
    return this.runTick();
  }

  protected runStep(): Promise<void> {
    return this.listenAll();
  }

  protected onTickFailed(error: unknown): void {
    this.failures.tickFailed(error, (cause) => this.logger.warn(`review-listener: ${cause}`));
  }

  // One organization with work at a time.
  private async listenAll(): Promise<void> {
    await this.tenants.each(
      await this.tickets.tenantsToReview(),
      (tenant) => this.listenIn(tenant),
      (error, { tenantId }) =>
        this.failures.tickFailed(error, (cause) =>
          this.logger.warn(`review-listener: ${tenantId}: ${cause}`),
        ),
    );
  }

  private async listenIn(tenant: TenantRef): Promise<void> {
    const tickets = await this.tickets.toReview(tenant);
    if (tickets.length === 0) {
      return;
    }
    // The open pull requests of an owner's repositories are read at once on each code host, with
    // their credential (D31). A code host, a repository or a ticket that fails alone is logged
    // and skipped; the others are listened to.
    for (const { owner, items } of this.owners.byOwner(tickets)) {
      for (const group of this.repositories.byCodeHost(items)) {
        await this.failures.isolate({
          work: () => this.listenOnHost(owner, group),
          skipped: (cause) => this.logger.warn(`review-listener: ${group.codeHost}: ${cause}`),
        });
      }
    }
  }

  private async listenOnHost(
    owner: OwnerRef,
    { codeHost, repositories }: CodeHostGroup<FollowedTicket>,
  ): Promise<void> {
    const host = this.codeHosts.of(codeHost);
    const ownIds = await this.ownAccountIds(owner, host);
    const reads = await host.listOpenPullRequestsOf(
      owner,
      repositories.map(({ repo }) => repo),
    );
    for (const { repo, items } of repositories) {
      await this.failures.isolate({
        work: () =>
          this.listenToRepo(
            { host, repo, ownIds, open: this.repositories.pullRequestsOf(reads, repo) },
            items,
          ),
        skipped: (cause) => this.logger.warn(`review-listener: ${repo}: ${cause}`),
      });
    }
  }

  private async listenToRepo(
    { host, repo, ownIds, open }: OpenOnRepository,
    tickets: readonly FollowedTicket[],
  ): Promise<void> {
    for (const ticket of tickets) {
      // A merged or declined pull request has nothing left to review: the sync updates its ticket.
      const pullRequest = open.find((pr) => pr.id === ticket.pullRequestId);
      if (pullRequest) {
        await this.failures.isolate({
          work: () =>
            this.listenTo({
              host,
              repo,
              ticket,
              pullRequest,
              developerIds: [...ownIds, ...pullRequest.authorIds],
            }),
          skipped: (cause) => this.logger.warn(`review-listener: ${ticket.key}: ${cause}`),
        });
      }
    }
  }

  // The comments after the newest handled — by the resolver, or by a session started for it —, in
  // the code host's order of its cursors.
  private async listenTo({
    host,
    repo,
    ticket,
    pullRequest,
    developerIds,
  }: ReviewTarget): Promise<void> {
    const after = host.newestCursor([ticket.lastCommentSeen, ticket.reviewCommentCursor]);
    const comments = await host.listComments(ticket.owner, { repo, id: pullRequest.id, after });
    const newest = host.newestCursor(comments.map((comment) => comment.cursor));
    if (newest === null) {
      return;
    }
    const toReview = this.comments.toReview({ comments, developerIds });
    if (toReview.length > 0) {
      // The review already queued of the ticket, if any, takes them: it reads them when it starts.
      await this.queue.enqueueFollowUp({
        owner: ticket.owner,
        projectId: ticket.projectId,
        ticketId: ticket.id,
        slot: ticket.slot,
        trigger: 'schedule',
      });
      this.logger.log(
        `${ticket.key}: ${toReview.length} new comments on PR #${pullRequest.id}, review session queued`,
      );
    }
    await this.tickets.setReviewCommentCursor(ticket.owner, ticket.id, newest);
  }

  // The account of the owner's code host token, when the token may read it: their comments are
  // replies. The PR author is enough otherwise.
  private ownAccountIds(owner: OwnerRef, host: CodeHost): Promise<string[]> {
    return this.caches.kept(
      this.accounts,
      `${owner.memberId}:${host.connectorKey}`,
      () => host.currentAccountIds(owner).catch((): string[] => []),
      { ttlMs: ACCOUNT_TTL_MS },
    );
  }
}
