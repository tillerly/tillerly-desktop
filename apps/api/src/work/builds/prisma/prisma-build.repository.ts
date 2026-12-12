import { Injectable } from '@nestjs/common';
import { PrismaDomainEventWriter } from '../../../domain-events/prisma/prisma-domain-event.writer';
import type { DomainEventTransaction } from '../../../domain-events/prisma/prisma-domain-event.types';
import { PrismaService } from '../../../prisma/prisma.service';
import { BuildMapper, buildFollowedTicketSelect } from '../build.mapper';
import { BuildRepository } from '../build.repository';
import { BuildStateUtils } from '../utils/build-state.utils';
import type { BuildFollowedTicket, BuildsRead } from '../builds.interface';
import type { FoldedBuildState } from '../builds.types';
import type { TenantRef } from '../../../tenancy/tenancy.interface';
import { FOLLOWED } from './prisma-build.queries';

// The build sync's share of PostgreSQL: the organizations and the tickets it follows, and a read of
// the builds recorded with the move of the head commit's folded state, BuildChanged, in one
// transaction.
@Injectable()
export class PrismaBuildRepository extends BuildRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: BuildMapper,
    private readonly states: BuildStateUtils,
    private readonly outbox: PrismaDomainEventWriter,
  ) {
    super();
  }

  // One GROUP BY on the tickets' index that leads with the status: as long as the work.
  async tenantsFollowed(): Promise<TenantRef[]> {
    const groups = await this.prisma.ticket.groupBy({ by: ['tenantId'], where: FOLLOWED });
    return groups.map((group) => this.mapper.toTenant(group));
  }

  async followed({ tenantId }: TenantRef): Promise<BuildFollowedTicket[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, ...FOLLOWED },
      select: buildFollowedTicketSelect,
    });
    return rows.map((row) => this.mapper.toFollowed(row));
  }

  // One upsert per build, keyed by the provider's own id: a build read again only moves.
  async record({ ticket, provider, builds }: BuildsRead): Promise<void> {
    await this.outbox.transaction(async (tx) => {
      const before = await this.foldedOf(tx, ticket);
      for (const build of builds) {
        const data = this.mapper.toData(ticket.id, provider, build);
        await tx.build.upsert({
          where: { provider_externalId: { provider, externalId: build.externalId } },
          create: data,
          update: data,
        });
      }
      const after = await this.foldedOf(tx, ticket);
      return {
        value: undefined,
        events: this.states
          .announced(before, after)
          .map((state) => this.mapper.toBuildChanged(ticket, state)),
      };
    });
  }

  private async foldedOf(
    tx: DomainEventTransaction,
    { id, headCommit }: BuildFollowedTicket,
  ): Promise<FoldedBuildState> {
    const rows = await tx.build.findMany({
      where: { ticketId: id, commit: headCommit },
      select: { provider: true, pipeline: true, number: true, commit: true, state: true },
    });
    return this.states.foldHead(headCommit, rows);
  }
}
