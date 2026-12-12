import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { TenantRef } from '../tenancy/tenancy.interface';
import { TenantPeriodicJob } from '../tenancy/tenant-periodic-job';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { PullRequestSyncService } from '../work/pull-request-sync/pull-request-sync.service';
import { PullRequestWalkService } from '../work/pull-request-sync/pull-request-walk.service';
import { PULL_REQUEST_WATCH } from '../work/pull-request-sync/pull-request-sync.constants';
import type { WalkedRepository } from '../work/pull-request-sync/pull-request-sync-internal.interface';
import { VendorFailureUtils } from '../connectors/utils/vendor-failure.utils';
import { PULL_REQUEST_WATCH_MS } from './follow-up.constants';
import { ReviewListenerService } from './review-listener.service';

// The pull request watch (D192): every 2 minutes, in each organization with tickets whose pull request
// is followed, each owner's open pull requests on each code host are read once (the walk), and on
// that read the pull request sync, then the review listener, take their tickets of each repository.
// A slow review delays the merges read after it in the same tick, never by a whole interval. A code
// host's credential refused ends the organization's share of the tick in silence: the Connectors page
// says why.
@Injectable()
export class PullRequestWatchService extends TenantPeriodicJob {
  protected readonly loopName = PULL_REQUEST_WATCH;
  protected readonly logger = new Logger('PullRequestWatchService');

  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly walk: PullRequestWalkService,
    private readonly sync: PullRequestSyncService,
    private readonly reviews: ReviewListenerService,
    private readonly failures: VendorFailureUtils,
  ) {
    super();
  }

  @Interval(PULL_REQUEST_WATCH, PULL_REQUEST_WATCH_MS)
  watch(): Promise<void> {
    return this.runTick();
  }

  protected tenantsWithWork(): Promise<TenantRef[]> {
    return this.tickets.tenantsToSync();
  }

  protected async runIn(tenant: TenantRef): Promise<void> {
    await this.walk.walk(await this.tickets.toSync(tenant), (repository) => this.visit(repository));
  }

  protected causeOf(error: unknown): string | null {
    return this.failures.causeOf(error);
  }

  private async visit(repository: WalkedRepository): Promise<void> {
    await this.sync.syncRepository(repository);
    await this.reviews.listenToRepository(repository);
  }
}
