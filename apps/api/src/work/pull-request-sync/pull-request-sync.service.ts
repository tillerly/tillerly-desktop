import { Injectable, Logger } from '@nestjs/common';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import type { PullRequest } from '../../connectors/code-hosts/code-hosts.interface';
import { HumanActionsService } from '../human-actions/human-actions.service';
import { FollowedTicketRepository } from '../tickets/followed-ticket.repository';
import { VendorFailureUtils } from '../../connectors/utils/vendor-failure.utils';
import { Transactions } from '../../prisma/transactions';
import { PullRequestMatchUtils } from './utils/pull-request-match.utils';
import { CLOSED_PULL_REQUEST_STATES, PULL_REQUEST_OPEN } from '../work.constants';
import { PULL_REQUEST_SYNC } from './pull-request-sync.constants';
import type { FollowedTicket, PullRequestFacts, TicketRef } from '../work.interface';
import type { FoundPullRequest } from './pull-request-sync.interface';
import type { PullRequestOutcome } from './pull-request-sync.types';
import type { TicketStatus } from '../work.types';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import type { WalkedRepository } from './pull-request-sync-internal.interface';

// The pull request sync, a step of the pull request watch (D192): follows the pull requests of the
// resolvers' tickets on the code host, so their status is right even when no resolver runs on the
// repository — a PR opened by the human makes the ticket pr_open, a merged PR makes it merged, even
// while it waits for its member (D210), and the tickets of a plan waiting for it can start.
@Injectable()
export class PullRequestSyncService {
  private readonly logger = new Logger('PullRequestSyncService');

  // How a ticket's pull request is found, by the ticket's status: among the open ones read for its
  // repository, else asked for alone — a pushed ticket's among its branch's in any state (one opened
  // and merged between two ticks is never among the open ones), an open one's by its id, one's waiting
  // for its member or in progress by its id, else among its branch's. A ticket in progress is only read
  // before a cancel (refresh).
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
    needs_human: async (ticket, open) =>
      this.match.ofId(open, ticket) ?? (await this.ofOwn(ticket)),
    in_progress: (ticket) => this.ofOwn(ticket),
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
    private readonly failures: VendorFailureUtils,
    private readonly match: PullRequestMatchUtils,
    private readonly transactions: Transactions,
  ) {}

  // One ticket's pull request read now, alone, as the next tick would act on it: what the Builder
  // asks before a ticket leaves it, so that a merge the sync has not seen yet is not cancelled, whatever
  // the ticket's status: one waiting for its member, or in progress, may have been merged too. It
  // reads only that ticket's pull request, and a code host that fails throws: the caller decides.
  // The ticket is the one of its key in the organization (D61), on whichever member's project it is
  // held.
  async refresh(tenant: TenantRef, ref: TicketRef): Promise<void> {
    for (const ticket of await this.tickets.openOfKey(tenant, ref)) {
      await this.syncTicket(ticket, []);
    }
  }

  // One repository the watch read: each ticket's pull request found among its open ones, or asked
  // for alone. A ticket that fails alone is logged and skipped: a wrong codeHostRepo or a pull request
  // id the code host does not know must not stop the merges of every other ticket.
  async syncRepository({ open, tickets }: WalkedRepository): Promise<void> {
    for (const ticket of tickets) {
      await this.failures.isolate({
        work: () => this.syncTicket(ticket, open),
        skipped: (cause) => this.logger.warn(`${PULL_REQUEST_SYNC}: ${ticket.key}: ${cause}`),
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
      status: PULL_REQUEST_OPEN,
    });
    await this.humanActions.pullRequestOpened(ticket.owner, ticket);
    await this.followHead({ ticket, pullRequest });
  }

  // Merged or closed: the ticket takes its status, and the pull request's id when it had none (one
  // opened and closed between two ticks).
  private async closed({ ticket, pullRequest }: FoundPullRequest): Promise<void> {
    const status = CLOSED_PULL_REQUEST_STATES[pullRequest.state] ?? ticket.status;
    const written = await this.transactions.run(() =>
      this.close(ticket, { pullRequestId: pullRequest.id, status }),
    );
    if (written === 0) return;
    this.logger.log(`${ticket.key}: PR #${pullRequest.id} ${status}`);
  }

  // The ticket closed and what its stopped sessions asked, which waits for nobody any more, in the
  // transaction of the caller: a ticket closed is read by no tick again, so questions left open by a
  // write that failed would stay open for ever. A ticket cancelled, claimed again or moved on
  // meanwhile keeps what it has.
  private async close(ticket: FollowedTicket, facts: PullRequestFacts): Promise<number> {
    const written = await this.tickets.recordPullRequest(ticket.owner, ticket, facts);
    if (written === 0) return 0;
    await this.humanActions.ticketClosed(ticket.owner, ticket);
    return written;
  }

  // A code host may abbreviate the head commit (Bitbucket does); the builds are found by the full
  // hash. It is read only when the head moved (PullRequestMatchUtils.movedHeadsOf), so an unchanged
  // head costs no call.
  private async followHead({ ticket, pullRequest }: FoundPullRequest): Promise<void> {
    for (const hash of this.match.movedHeadsOf(ticket, pullRequest)) {
      const commit = await this.codeHosts.of(ticket.codeHost).fullCommitHash(ticket.owner, {
        repo: ticket.codeHostRepo ?? '',
        hash,
      });
      await this.tickets.setHeadCommit(ticket.owner, {
        id: ticket.id,
        claimedAt: ticket.claimedAt,
        commit,
      });
    }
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

  // The pull request the ticket has, else its branch's of this lifecycle.
  private async ofOwn(ticket: FollowedTicket): Promise<PullRequest | undefined> {
    return (await this.ofId(ticket)) ?? this.match.ofLifecycle(await this.ofBranch(ticket), ticket);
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
