import { Injectable } from '@nestjs/common';
import { PrismaDomainEventWriter } from '../../../domain-events/prisma/prisma-domain-event.writer';
import { PrismaService } from '../../../prisma/prisma.service';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { PlanMapper, planEventSelect } from '../../plan.mapper';
import type { PlanOfTenant } from '../../plans.interface';
import type { PlanStatus } from '../../plans.types';
import { editablePlanWhere } from '../../prisma/prisma-plan.queries';
import { PlanPublishingRepository } from '../plan-publishing.repository';
import { PUBLISHING_OUTCOME_EVENTS } from '../publishing.constants';
import type { PublishingOutcome, PublishingStart } from '../publishing.interface';

// The Prisma implementation of `PlanPublishingRepository`: a plan's status around its publishing —
// reopened when a draft is written (`reopenIfPublished`), started on the condition that the plan
// is editable and with the repository it publishes on (`startPublishing`), stopped, finished with
// its outcome's event in the outbox's transaction (`finishPublishing`) — and its epic's key.
@Injectable()
export class PrismaPlanPublishingRepository extends PlanPublishingRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PlanMapper,
    private readonly outbox: PrismaDomainEventWriter,
  ) {
    super();
  }

  async reopenIfPublished(planId: string): Promise<void> {
    await this.prisma.plan.updateMany({
      where: { id: planId, status: 'published' },
      data: { status: 'draft' },
    });
  }

  async startPublishing(
    owner: OwnerRef,
    { planId, documentationProjectId }: PublishingStart,
  ): Promise<number> {
    const { count } = await this.prisma.plan.updateMany({
      where: editablePlanWhere(owner, planId),
      data: { status: 'publishing', documentationProjectId },
    });
    return count;
  }

  async stopPublishing(planId: string, status: PlanStatus): Promise<void> {
    await this.prisma.plan.updateMany({
      where: { id: planId, status: 'publishing' },
      data: { status },
    });
  }

  async finishPublishing(
    planId: string,
    { status, publishedAt }: PublishingOutcome,
  ): Promise<boolean> {
    return this.outbox.transaction(async (tx) => {
      const { count } = await tx.plan.updateMany({
        where: { id: planId, status: 'publishing' },
        data: { status, publishedAt },
      });
      // Only a plan this write moved out of publishing announces its outcome.
      const moved = await tx.plan.findMany({
        where: { id: planId },
        select: planEventSelect,
        take: count,
      });
      return {
        value: count === 1,
        events: moved.flatMap((plan) =>
          PUBLISHING_OUTCOME_EVENTS[status].map((name) => this.mapper.toPlanEvent(name, plan)),
        ),
      };
    });
  }

  async recordEpic({ tenantId, planId }: PlanOfTenant, key: string): Promise<void> {
    await this.prisma.plan.update({
      where: { id: planId, tenantId },
      data: { epicKey: key, createEpic: false },
    });
  }
}
