import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PeriodicJob } from '../../common/periodic-job';
import { ErrorUtils } from '../../common/utils/error.utils';
import type { CiProvider } from '../../connectors/ci/ci-provider.port';
import { CI_PROVIDERS } from '../../connectors/ci/ci.constants';
import { BuildRepository } from './build.repository';
import { BUILD_SYNC_MS } from './builds.constants';
import { OwnerUtils } from '../../tenancy/utils/owner.utils';
import type { BuildFollowedTicket } from './builds.interface';
import type { OwnedGroup, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { BuildSyncFailureUtils } from './utils/build-sync-failure.utils';
import { TenantLoopUtils } from '../../tenancy/utils/tenant-loop.utils';

// Follows the CI builds of the head commit of every open pull request, with each CI provider that
// has a credential, so that the Builder sees a build go red or green. It never names a provider.
@Injectable()
export class BuildSyncService extends PeriodicJob {
  private readonly logger = new Logger('BuildSyncService');

  constructor(
    private readonly builds: BuildRepository,
    @Inject(CI_PROVIDERS) private readonly providers: readonly CiProvider[],
    private readonly errors: ErrorUtils,
    private readonly owners: OwnerUtils,
    private readonly tenants: TenantLoopUtils,
    private readonly failures: BuildSyncFailureUtils,
  ) {
    super();
  }

  @Interval('build-sync', BUILD_SYNC_MS)
  sync(): Promise<void> {
    return this.runTick();
  }

  protected runStep(): Promise<void> {
    return this.syncAll();
  }

  protected onTickFailed(error: unknown): void {
    this.logger.error(`build-sync: ${this.errors.messageOf(error)}`);
  }

  // One organization with work at a time.
  private async syncAll(): Promise<void> {
    await this.tenants.each(
      await this.builds.tenantsFollowed(),
      (tenant) => this.syncTenant(tenant),
      (error, { tenantId }) =>
        this.logger.error(`build-sync: ${tenantId}: ${this.errors.messageOf(error)}`),
    );
  }

  private async syncTenant(tenant: TenantRef): Promise<void> {
    const tickets = await this.builds.followed(tenant);
    for (const provider of this.providers) {
      await this.syncProvider(provider, tickets);
    }
  }

  private async syncProvider(provider: CiProvider, tickets: BuildFollowedTicket[]): Promise<void> {
    for (const group of this.owners.byOwner(tickets)) {
      await this.syncOwner(provider, group);
    }
  }

  // The tickets of one owner, read with their credential (D31). An owner without a credential of
  // the provider is not asked. A ticket that fails — its repository not read by the credential, a
  // 5xx — is left until the next tick, and the others still go on; a failure that would refuse
  // them all — the credential refused, the rate limit reached — ends the owner's tick. The Connectors
  // page says why.
  private async syncOwner(
    provider: CiProvider,
    { owner, items: tickets }: OwnedGroup<BuildFollowedTicket>,
  ): Promise<void> {
    if (!(await provider.isConfigured(owner))) {
      return;
    }
    try {
      for (const ticket of tickets) {
        await this.failures.isolate({
          work: () => this.syncTicket(provider, owner, ticket),
          skipped: (cause) =>
            this.logger.warn(`build-sync: ${provider.connectorKey}: ${ticket.key}: ${cause}`),
          refusedStatuses: provider.refusedStatuses,
        });
      }
    } catch (error) {
      this.logger.warn(`build-sync: ${provider.connectorKey}: ${this.errors.messageOf(error)}`);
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
