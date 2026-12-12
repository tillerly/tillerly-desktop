import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ErrorUtils } from '../../common/utils/error.utils';
import type { CiProvider } from '../../connectors/ci/ci-provider.port';
import { CI_PROVIDERS } from '../../connectors/ci/ci.constants';
import { BuildRepository } from './build.repository';
import { BUILD_SYNC, BUILD_SYNC_MS } from './builds.constants';
import { OwnerUtils } from '../../tenancy/utils/owner.utils';
import type { BuildFollowedTicket } from './builds.interface';
import type { OwnedGroup, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { BuildSyncFailureUtils } from './utils/build-sync-failure.utils';
import { TenantPeriodicJob } from '../../tenancy/tenant-periodic-job';

// Follows the CI builds of the head commit of every open pull request, with each CI provider that
// has a credential, so that the Builder sees a build go red or green. It never names a provider.
@Injectable()
export class BuildSyncService extends TenantPeriodicJob {
  protected readonly loopName = BUILD_SYNC;
  protected readonly logger = new Logger('BuildSyncService');

  constructor(
    private readonly builds: BuildRepository,
    @Inject(CI_PROVIDERS) private readonly providers: readonly CiProvider[],
    private readonly errors: ErrorUtils,
    private readonly owners: OwnerUtils,
    private readonly failures: BuildSyncFailureUtils,
  ) {
    super();
  }

  @Interval(BUILD_SYNC, BUILD_SYNC_MS)
  sync(): Promise<void> {
    return this.runTick();
  }

  protected tenantsWithWork(): Promise<TenantRef[]> {
    return this.builds.tenantsFollowed();
  }

  protected causeOf(error: unknown): string {
    return this.errors.messageOf(error);
  }

  protected async runIn(tenant: TenantRef): Promise<void> {
    const tickets = await this.builds.followed(tenant);
    for (const provider of this.providers) {
      await this.syncProvider(provider, tickets);
    }
  }

  private async syncProvider(provider: CiProvider, tickets: BuildFollowedTicket[]): Promise<void> {
    for (const group of await this.configuredOwners(provider, this.owners.byOwner(tickets))) {
      await this.syncOwner(provider, group);
    }
  }

  // The owners with a credential of the provider: one without is not asked. One owner after the
  // other, never all at once.
  private async configuredOwners(
    provider: CiProvider,
    groups: OwnedGroup<BuildFollowedTicket>[],
  ): Promise<OwnedGroup<BuildFollowedTicket>[]> {
    const configured: boolean[] = [];
    for (const { owner } of groups) {
      configured.push(await provider.isConfigured(owner));
    }
    return groups.filter((_group, index) => configured[index]);
  }

  // The tickets of one owner, read with their credential (D31). A ticket that fails — its repository not read by the credential, a
  // 5xx — is left until the next tick, and the others still go on; a failure that would refuse
  // them all — the credential refused, the rate limit reached — ends the owner's tick. The Connectors
  // page says why.
  private async syncOwner(
    provider: CiProvider,
    { owner, items: tickets }: OwnedGroup<BuildFollowedTicket>,
  ): Promise<void> {
    try {
      for (const ticket of tickets) {
        await this.failures.isolate({
          work: () => this.syncTicket(provider, owner, ticket),
          skipped: (cause) =>
            this.logger.warn(`${BUILD_SYNC}: ${provider.connectorKey}: ${ticket.key}: ${cause}`),
          refusedStatuses: provider.refusedStatuses,
        });
      }
    } catch (error) {
      this.logger.warn(`${BUILD_SYNC}: ${provider.connectorKey}: ${this.errors.messageOf(error)}`);
    }
  }

  private async syncTicket(
    provider: CiProvider,
    owner: OwnerRef,
    ticket: BuildFollowedTicket,
  ): Promise<void> {
    const builds = await provider.buildsOf(owner, {
      commit: ticket.headCommit,
      repositoryUrl: ticket.remoteUrl,
    });
    await this.builds.record({ ticket, provider: provider.connectorKey, builds });
  }
}
