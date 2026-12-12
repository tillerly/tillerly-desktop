import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { ActorMapper, actorSelectOf } from '../actor.mapper';
import { ActorRepository } from '../actor.repository';
import type { ActorProfile, ActorRecord } from '../actors.interface';
import type { ActorType } from '../actors.types';
import type { ResolverSlotsChange } from '../../settings/settings.interface';
import { ACTIVE_RUN_STATUSES } from '../../runs/runs.constants';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';

// The actors in PostgreSQL: `actors` and their organization's `actors_configurations`, read by
// organization; `changeInstances` upserts a limit by `(actor_id, organization_id)`, joining the
// open transaction; `busySlotsTurnedOff` reads, from `runs`, the member's sessions on the resolvers
// a lowering turns off; `ensure` writes an actor's name and description, the code's, at every
// start.
@Injectable()
export class PrismaActorRepository extends ActorRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: ActorMapper,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async list({ tenantId }: TenantRef): Promise<ActorRecord[]> {
    const rows = await this.prisma.actor.findMany({ select: actorSelectOf(tenantId) });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async findById({ tenantId }: TenantRef, id: string): Promise<ActorRecord | null> {
    const row = await this.prisma.actor.findUnique({
      where: { id },
      select: actorSelectOf(tenantId),
    });
    return row && this.mapper.toRecord(row);
  }

  async changeInstances(
    { tenantId }: TenantRef,
    actorId: string,
    instances: number,
  ): Promise<void> {
    await this.transactions.client().actorConfiguration.upsert({
      where: { actorId_tenantId: { actorId, tenantId } },
      create: { actorId, tenantId, instances },
      update: { instances },
    });
  }

  async busySlotsTurnedOff(
    { tenantId, memberId }: OwnerRef,
    { actorId, from, to }: ResolverSlotsChange,
  ): Promise<number[]> {
    const rows = await this.prisma.run.findMany({
      where: {
        actorId,
        tenantId,
        memberId,
        slot: { gt: to, lte: from },
        status: { in: [...ACTIVE_RUN_STATUSES] },
      },
      distinct: ['slot'],
      orderBy: { slot: 'asc' },
      select: { slot: true },
    });
    return rows.map((row) => row.slot);
  }

  async ensure(type: ActorType, profile: ActorProfile): Promise<void> {
    await this.prisma.actor.upsert({
      where: { type },
      create: { type, name: profile.name, description: profile.description },
      update: { name: profile.name, description: profile.description },
    });
  }
}
