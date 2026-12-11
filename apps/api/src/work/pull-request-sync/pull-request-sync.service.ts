import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PeriodicJob } from '../../common/periodic-job';
import type { CodeHostGroup } from '../../connectors/code-hosts/code-hosts.interface';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { RepositoryGroupsUtils } from '../../connectors/code-hosts/utils/repository-groups.utils';
import type { PullRequest } from '../../connectors/code-hosts/code-hosts.interface';
import { HumanActionsService } from '../human-actions/human-actions.service';
import { FollowedTicketRepository } from '../tickets/followed-ticket.repository';
import { CodeHostFailureUtils } from './utils/code-host-failure.utils';
import { PullRequestMatchUtils } from './utils/pull-request-match.utils';
import { CLOSED_PULL_REQUEST_STATES } from '../work.constants';
import { PULL_REQUEST_SYNC_MS } from './pull-request-sync.constants';
import type { FollowedTicket, TicketRef } from '../work.interface';
import type { FoundPullRequest } from './pull-request-sync.interface';
import type { PullRequestOutcome } from './pull-request-sync.types';
import type { TicketStatus } from '../work.types';
import { OwnerUtils } from '../../tenancy/utils/owner.utils';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { TenantLoopUtils } from '../../tenancy/utils/tenant-loop.utils';

// Follows the pull requests of the resolvers' tickets on the code host, so their status is right even
// when no resolver runs on the repository: a PR opened by the human makes the ticket pr_open, a
// merged PR makes it merged, and the tickets of a plan waiting for it can start.
@Injectable()
export class PullRequestSyncService extends PeriodicJob {
  private readonly logger = new Logger('PullRequestSyncService');

  // How a ticket's pull request is found, by the ticket's status: among the open ones read for its
  // repository, else asked for alone — a pushed ticket's among its branch's in any state (one opened
  // and merged between two ticks is never among the open ones), an open one's by its id.
  private readonly finders: Partial<
    Record<
      TicketStatus,
      (ticket: FollowedTicket, open: readonly PullRequest[]) => Promise<PullRequest | undefined>
    >
  > = {
    pushed: async (ticket, open) =>
      this.match.ofLifecycle(open, ticket) ??
      this.match.ofLifecycle(await this.ofBranch(ticket), ticket),
    pr_open: async (ticket, open) => this.match.ofId(open, ticket) ?? (await this.ofId(ticket)),
  };

  // What the pull request found does to its ticket.
  private readonly outcomes: Record<
    PullRequestOutcome,
    (found: FoundPullRequest) => Promise<void>
  > = {
    opened: (found) => this.opened(found),
    followed: (found) => this.followHead(found),
    closed: (found) => this.closed(found),
    ignored: () => Promise.resolve(),
  };

  constructor(
    private readonly tickets: FollowedTicketRepository,
    private readonly humanActions: HumanActionsService,
    private readonly codeHosts: CodeHostsService,
    private readonly failures: CodeHostFailureUtils,
    private readonly owners: OwnerUtils,
    private readonly tenants: TenantLoopUtils,
    private readonly match: PullRequestMatchUtils,
    private readonly repositories: RepositoryGroupsUtils,
  ) {
    super();
  }

  @Interval('pull-request-sync', PULL_REQUEST_SYNC_MS)
  sync(): Promise<void> {
    return this.runTick();
  }

  protected runStep(): Promise<void> {
    return this.syncAll();
  }

  protected onTickFailed(error: unknown): void {
    this.failures.tickFailed(error, (cause) => this.logger.error(`pull-request-sync: ${cause}`));
  }

  // One ticket's pull request read now, alone, as the next tick would act on it: what the Builder
  // asks before a ticket leaves it, so that a merge the sync has not seen yet is not cancelled. It
  // reads only that ticket's pull request, and a code host that fails throws: the caller decides.
  // The ticket is the one of its key in the organization (D61), on whichever member's project it is
  // held.
  async refresh(tenant: TenantRef, ref: TicketRef): Promise<void> {
    for (const ticket of await this.tickets.toSyncOfKey(tenant, ref)) {
      await this.syncTicket(ticket, []);
    }
  }

  // One organization with work at a time: a code host that refuses one organization's credential
  // ends its share of the tick, not the others'.
  private async syncAll(): Promise<void> {
    await this.tenants.each(
      await this.tickets.tenantsToSync(),
      (tenant) => this.syncTenant(tenant),
      (error, { tenantId }) =>
        this.failures.tickFailed(error, (cause) =>
          this.logger.error(`pull-request-sync: ${tenantId}: ${cause}`),
        ),
    );
  }

  private async syncTenant(tenant: TenantRef): Promise<void> {
    const tickets = await this.tickets.toSync(tenant);
    // The open pull requests of an owner's repositories are read at once on each code host, with
    // their credential (D31). A code host, a repository or a ticket that fails alone is logged
    // and skipped: a wrong codeHostRepo or a pull request id the code host does not know must not stop
    // the merges of every other ticket.
    for (const { owner, items } of this.owners.byOwner(tickets)) {
      for (const group of this.repositories.byCodeHost(items)) {
        await this.failures.isolate({
          work: () => this.syncHost(owner, group),
          skipped: (cause) => this.logger.warn(`pull-request-sync: ${group.codeHost}: ${cause}`),
        });
      }
    }
  }

  private async syncHost(
    owner: OwnerRef,
    { codeHost, repositories }: CodeHostGroup<FollowedTicket>,
  ): Promise<void> {
    const reads = await this.codeHosts.of(codeHost).listOpenPullRequestsOf(
      owner,
      repositories.map(({ repo }) => repo),
    );
    for (const { repo, items } of repositories) {
      await this.failures.isolate({
        work: () => this.syncRepo(this.repositories.pullRequestsOf(reads, repo), items),
        skipped: (cause) => this.logger.warn(`pull-request-sync: ${repo}: ${cause}`),
      });
    }
  }

  private async syncRepo(
    open: readonly PullRequest[],
    tickets: readonly FollowedTicket[],
  ): Promise<void> {
    for (const ticket of tickets) {
      await this.failures.isolate({
        work: () => this.syncTicket(ticket, open),
        skipped: (cause) => this.logger.warn(`pull-request-sync: ${ticket.key}: ${cause}`),
      });
    }
  }

  private async syncTicket(ticket: FollowedTicket, open: readonly PullRequest[]): Promise<void> {
    const pullRequest = await this.finders[ticket.status]?.(ticket, open);
    for (const found of [pullRequest].flatMap((pr) => (pr ? [{ ticket, pullRequest: pr }] : []))) {
      await this.outcomes[this.match.outcomeOf(ticket, found.pullRequest)](found);
    }
  }

  // A pushed branch whose pull request the human opened, and the commit at its head.
  private async opened({ ticket, pullRequest }: FoundPullRequest): Promise<void> {
    await this.tickets.recordPullRequest(ticket.owner, ticket, {
      pullRequestId: pullRequest.id,
      status: 'pr_open',
    });
    await this.humanActions.pullRequestOpened(ticket.owner, ticket);
    await this.followHead({ ticket, pullRequest });
  }

  // Merged or closed: the ticket takes its status, and the pull request's id when it had none (one
  // opened and closed between two ticks).
  private async closed({ ticket, pullRequest }: FoundPullRequest): Promise<void> {
    const status = CLOSED_PULL_REQUEST_STATES[pullRequest.state] ?? ticket.status;
    await this.tickets.recordPullRequest(ticket.owner, ticket, {
      pullRequestId: pullRequest.id,
      status,
    });
    this.logger.log(`${ticket.key}: PR #${pullRequest.id} ${status}`);
  }

  // A code host may abbreviate the head commit (Bitbucket does); the builds are found by the full
  // hash. It is read only when the abbreviation no longer prefixes the stored hash, so an unchanged
  // head costs no call.
  private async followHead({ ticket, pullRequest }: FoundPullRequest): Promise<void> {
    if (!pullRequest.headCommit || ticket.headCommit?.startsWith(pullRequest.headCommit)) {
      return;
    }
    const commit = await this.codeHosts.of(ticket.codeHost).fullCommitHash(ticket.owner, {
      repo: ticket.codeHostRepo ?? '',
      hash: pullRequest.headCommit,
    });
    await this.tickets.setHeadCommit(ticket.owner, {
      id: ticket.id,
      claimedAt: ticket.claimedAt,
      commit,
    });
  }

  private async ofBranch({
    owner,
    codeHost,
    codeHostRepo,
    branch,
  }: FollowedTicket): Promise<PullRequest[]> {
    return branch && codeHostRepo
      ? this.codeHosts.of(codeHost).listPullRequestsOfBranch(owner, { repo: codeHostRepo, branch })
      : [];
  }

  private async ofId({
    owner,
    codeHost,
    codeHostRepo,
    pullRequestId,
  }: FollowedTicket): Promise<PullRequest | undefined> {
    return pullRequestId && codeHostRepo
      ? this.codeHosts.of(codeHost).getPullRequest(owner, { repo: codeHostRepo, id: pullRequestId })
      : undefined;
  }
}
