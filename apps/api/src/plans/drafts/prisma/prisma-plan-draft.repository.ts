import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaTransactions } from '../../../prisma/prisma-transactions';
import type { PrismaTransactionClient } from '../../../prisma/prisma.types';
import { PrismaErrorsUtils } from '../../../prisma/utils/prisma-errors.utils';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import type { PlanOfTenant } from '../../plans.interface';
import { editablePlanWhere } from '../../prisma/prisma-plan.queries';
import type { PublishedPage } from '../../publishing/publishing.interface';
import type { DraftItem } from '../../publishing/publishing.types';
import { PlanDraftRepository } from '../plan-draft.repository';
import type {
  AdrDraftData,
  DomainTermData,
  DraftRef,
  ExistingTicketPlacement,
  TicketDraftWrite,
  TicketPlacement,
} from '../drafts.interface';

// The Prisma PlanDraftRepository: a plan's ticket drafts, ADRs and domain terms, each write of its
// owner held first in its transaction, and the publisher's records of each draft.
//
// The private `held` updates the plan on `editablePlanWhere` before the write; a P2025, or a P2003
// for a blocker deleted meanwhile, answers null and writes nothing. `saveTicket` and `deleteTicket`
// write every position in that one transaction; the publisher's records are scoped by plan and
// organization.
@Injectable()
export class PrismaPlanDraftRepository extends PlanDraftRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly errors: PrismaErrorsUtils,
    private readonly optional: OptionalUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async saveTicket(
    owner: OwnerRef,
    { planId, existingId, data, position, changed, blockedBy, placements, at }: TicketDraftWrite,
  ): Promise<string | null> {
    return this.held(owner, planId, async (tx) => {
      // Every save clears the last publish error: publishing again tries the draft as it is now.
      const row = { ...data, publishError: null };
      // A draft deleted meanwhile fails its update (P2025), as a blocker deleted meanwhile fails its
      // dependency (P2003): the save is refused as one on a plan that changed.
      const ticketId = existingId
        ? (
            await tx.planTicket.update({
              where: { id: existingId, planId },
              data: { ...row, position, ...this.optional.fieldsWhen(changed, { changedAt: at }) },
              select: { id: true },
            })
          ).id
        : (await tx.planTicket.create({ data: { ...row, planId, position }, select: { id: true } }))
            .id;
      await tx.planTicketDependency.deleteMany({ where: { blockedId: ticketId } });
      await tx.planTicketDependency.createMany({
        data: blockedBy.map((blockerId) => ({ blockerId, blockedId: ticketId })),
      });
      await this.place(tx, planId, placements, ticketId, at);
      return ticketId;
    });
  }

  async deleteTicket(
    owner: OwnerRef,
    { planId, id }: DraftRef,
    placements: ExistingTicketPlacement[],
    at: Date,
  ): Promise<number> {
    return this.written(
      this.held(owner, planId, async (tx) => {
        await tx.planTicket.deleteMany({ where: { id, planId } });
        await this.place(tx, planId, placements, id, at);
      }),
    );
  }

  async saveAdr(
    owner: OwnerRef,
    planId: string,
    existingId: string | null,
    { tags, ...data }: AdrDraftData,
  ): Promise<string | null> {
    const row = { ...data, publishError: null };
    return this.held(owner, planId, async (tx) => {
      const adrId = existingId
        ? await tx.planAdr
            .updateMany({ where: { id: existingId, planId }, data: row })
            .then(() => existingId)
        : (await tx.planAdr.create({ data: { ...row, planId }, select: { id: true } })).id;
      // Its tags in their order, in place of those it had: an ADR deleted meanwhile fails their insert
      // (P2003), and the save is refused as one on a plan that changed.
      await tx.adrTag.deleteMany({ where: { adrId } });
      await tx.adrTag.createMany({ data: tags.map((tag, position) => ({ adrId, position, tag })) });
      return adrId;
    });
  }

  async deleteAdr(owner: OwnerRef, { planId, id }: DraftRef): Promise<number> {
    return this.written(
      this.held(owner, planId, (tx) => tx.planAdr.deleteMany({ where: { id, planId } })),
    );
  }

  async saveDomainTerm(
    owner: OwnerRef,
    planId: string,
    existingId: string | null,
    data: DomainTermData,
  ): Promise<string | null> {
    const row = { ...data, publishError: null };
    return this.held(owner, planId, async (tx) =>
      existingId
        ? tx.planDomainTerm
            .updateMany({ where: { id: existingId, planId }, data: row })
            .then(() => existingId)
        : (await tx.planDomainTerm.create({ data: { ...row, planId }, select: { id: true } })).id,
    );
  }

  async deleteDomainTerm(owner: OwnerRef, { planId, id }: DraftRef): Promise<number> {
    return this.written(
      this.held(owner, planId, (tx) => tx.planDomainTerm.deleteMany({ where: { id, planId } })),
    );
  }

  // A draft of the plan, in the plan's organization: the publisher records only on its own plan.
  async recordTicketPublished(
    { tenantId, planId }: PlanOfTenant,
    id: string,
    key: string,
    at: Date,
  ): Promise<number> {
    const { count } = await this.prisma.planTicket.updateMany({
      where: { id, planId, plan: { tenantId } },
      data: { ticketKey: key, publishedAt: at, publishError: null, changedAt: null },
    });
    return count;
  }

  async recordAdrPublished(
    { tenantId, planId }: PlanOfTenant,
    id: string,
    { url, pageId }: PublishedPage,
    at: Date,
  ): Promise<number> {
    const { count } = await this.prisma.planAdr.updateMany({
      where: { id, planId, plan: { tenantId } },
      data: { pageUrl: url, pageId, publishedAt: at, publishError: null },
    });
    return count;
  }

  async recordDomainTermPublished(
    { tenantId, planId }: PlanOfTenant,
    id: string,
    at: Date,
  ): Promise<number> {
    const { count } = await this.prisma.planDomainTerm.updateMany({
      where: { id, planId, plan: { tenantId } },
      data: { publishedAt: at, publishError: null },
    });
    return count;
  }

  // The publish error of one kind of draft.
  async recordPublishError(
    item: DraftItem,
    { tenantId, planId }: PlanOfTenant,
    id: string,
    message: string,
  ): Promise<number> {
    const where = { id, planId, plan: { tenantId } };
    const data = { publishError: message };
    const writes: Record<DraftItem, () => Promise<Prisma.BatchPayload>> = {
      ticket: () => this.prisma.planTicket.updateMany({ where, data }),
      adr: () => this.prisma.planAdr.updateMany({ where, data }),
      domain_term: () => this.prisma.planDomainTerm.updateMany({ where, data }),
    };
    const { count } = await writes[item]();
    return count;
  }

  // The positions of the plan's tickets, each moved one marked changed when it is published; a
  // placement with no id is the ticket just saved.
  private async place(
    tx: PrismaTransactionClient,
    planId: string,
    placements: readonly TicketPlacement[],
    savedId: string,
    at: Date,
  ): Promise<void> {
    for (const placement of placements) {
      await tx.planTicket.updateMany({
        where: { id: placement.id ?? savedId, planId },
        data: {
          position: placement.position,
          ...this.optional.fieldsWhen(placement.changed, { changedAt: at }),
        },
      });
    }
  }

  // A write of the plan's owner, held first in its transaction: the plan still theirs and not being
  // published, an update its where must find (P2025 otherwise, and the transaction rolls back). Its
  // statements are scoped to the plan; the one that fails on a missing row is a ticket's save, whose
  // draft or blocker was deleted meanwhile (P2025, P2003). Null when the plan was not held, or changed
  // under the write, and nothing was written.
  private held<T>(
    owner: OwnerRef,
    planId: string,
    write: (tx: PrismaTransactionClient) => Promise<T>,
  ): Promise<T | null> {
    return this.transactions
      .run(async () => {
        const tx = this.transactions.client();
        await tx.plan.update({
          where: editablePlanWhere(owner, planId),
          data: { ownerId: owner.memberId },
          select: { id: true },
        });
        return write(tx);
      })
      .catch((error: unknown) =>
        this.errors.isRecordNotFound(error) || this.errors.isForeignKeyViolation(error)
          ? null
          : Promise.reject(error),
      );
  }

  // 1 once a held write is done, 0 when the plan was not held.
  private async written<T>(write: Promise<T | null>): Promise<number> {
    return (await write) === null ? 0 : 1;
  }
}
