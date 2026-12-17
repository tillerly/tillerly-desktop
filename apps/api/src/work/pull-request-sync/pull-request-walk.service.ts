import { Injectable, Logger } from '@nestjs/common';
import type { CodeHostGroup } from '../../connectors/code-hosts/code-hosts.interface';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { RepositoryGroupsUtils } from '../../connectors/code-hosts/utils/repository-groups.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { OwnerUtils } from '../../tenancy/utils/owner.utils';
import type { FollowedTicket } from '../work.interface';
import { PULL_REQUEST_WATCH } from './pull-request-sync.constants';
import type { RepositoryVisit } from './pull-request-sync-internal.types';
import { VendorFailureUtils } from '../../connectors/utils/vendor-failure.utils';

// The walk of the pull request watch (D192): the followed tickets by owner — each read with their
// credential (D31) —, then by code host and repository; each owner's open pull requests on a code
// host read once, for all their repositories there (one query on GitHub, a call per repository on
// Bitbucket), and each repository handed, with its tickets, to what the watch does with it. A code
// host or a repository that fails alone is logged and skipped; a failure of the code host as a whole —
// an owner's credential missing, expired or refused, the code host not reached
// (VendorFailureUtils.endsTick) — ends that owner's share of the tick on it alone, in silence: their
// other code hosts and the other owners are read.
@Injectable()
export class PullRequestWalkService {
  private readonly logger = new Logger('PullRequestWalkService');

  constructor(
    private readonly codeHosts: CodeHostsService,
    private readonly failures: VendorFailureUtils,
    private readonly owners: OwnerUtils,
    private readonly repositories: RepositoryGroupsUtils,
  ) {}

  async walk(tickets: readonly FollowedTicket[], visit: RepositoryVisit): Promise<void> {
    for (const { owner, items } of this.owners.byOwner(tickets)) {
      for (const group of this.repositories.byCodeHost(items)) {
        await this.failures.endingAlone(() =>
          this.failures.isolate({
            work: () => this.walkHost(owner, group, visit),
            skipped: (cause) =>
              this.logger.warn(`${PULL_REQUEST_WATCH}: ${group.codeHost}: ${cause}`),
          }),
        );
      }
    }
  }

  private async walkHost(
    owner: OwnerRef,
    { codeHost, repositories }: CodeHostGroup<FollowedTicket>,
    visit: RepositoryVisit,
  ): Promise<void> {
    const host = this.codeHosts.of(codeHost);
    const reads = await host.listOpenPullRequestsOf(
      owner,
      repositories.map(({ repo }) => repo),
    );
    for (const { repo, items } of repositories) {
      await this.failures.isolate({
        work: () =>
          visit({
            owner,
            host,
            repo,
            open: this.repositories.pullRequestsOf(reads, repo),
            tickets: items,
          }),
        skipped: (cause) => this.logger.warn(`${PULL_REQUEST_WATCH}: ${repo}: ${cause}`),
      });
    }
  }
}
