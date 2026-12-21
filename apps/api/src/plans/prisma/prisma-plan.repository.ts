import { BUILDER_ACTIVE } from '../plans.constants';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PlanMapper, planSelect, planSummarySelect } from '../plan.mapper';
import { PlanRepository } from '../plan.repository';
import type {
  NewImportedPlan,
  NewPlan,
  PlanChange,
  PlanReassignment,
  PlanRecord,
  PlanSummaryRecord,
} from '../plans.interface';
import type { PageSlice } from '../../common/common.interface';
import type { PageQuery } from '../../common/common.types';
import { PaginationUtils } from '../../common/utils/pagination.utils';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { heldPlanWhere } from './prisma-plan.queries';
import { HeldPlanUtils } from './utils/held-plan.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';

// The Prisma PlanRepository: the plans and their repositories — a page of the list, a plan by id
// or while it is a member's, its creation, held change and delete, and its move to another member.
//
// `page` reads a page of `PlanSummaryRecord`s by `PaginationUtils` (D122); `findById` goes through
// `PrismaTransactions.client()`, so it reads inside a transaction; `change` is held, its P2025 read
// as 0, and ends by leaving `documentationProjectId` to none when its project left the plan;
// `reassign` is a conditional write on the old owner, moving the repositories, tickets and
// publishing repository onto the new owner's projects and clearing the conversation's session, in
// the transaction open in the call.
@Injectable()
export class PrismaPlanRepository extends PlanRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PlanMapper,
    private readonly transactions: PrismaTransactions,
    private readonly holds: HeldPlanUtils,
    private readonly optional: OptionalUtils,
    private readonly pages: PaginationUtils,
  ) {
    super();
  }

  // Read by plans_tenant_id_updated_at_id_idx, in its order: the page stops at its last row.
  async page({ tenantId }: TenantRef, query: PageQuery): Promise<PageSlice<PlanSummaryRecord>> {
    const rows = await this.prisma.plan.findMany({
      where: { tenantId },
      select: planSummarySelect,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      ...this.pages.args(query),
    });
    const page = this.pages.pageOf(rows, query);
    return { rows: page.rows.map((row) => this.mapper.toSummaryRecord(row)), next: page.next };
  }

  async findById({ tenantId }: TenantRef, id: string): Promise<PlanRecord | null> {
    const row = await this.transactions.client().plan.findUnique({
      where: { id, tenantId },
      select: planSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async findOfOwner({ tenantId, memberId }: OwnerRef, id: string): Promise<PlanRecord | null> {
    const row = await this.transactions.client().plan.findUnique({
      where: { id, tenantId, ownerId: memberId },
      select: planSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async keyChosenOnBranch({ tenantId }: TenantRef, branch: string): Promise<string | null> {
    const row = await this.prisma.planTicket.findFirst({
      where: {
        branch,
        plan: { tenantId, builderTicket: { status: BUILDER_ACTIVE } },
      },
      select: { ticketKey: true },
    });
    return row?.ticketKey ?? null;
  }

  async create({
    owner,
    title,
    epicKey,
    createEpic,
    projectIds,
    brief,
    documentationProjectId,
  }: NewPlan): Promise<string> {
    const plan = await this.prisma.plan.create({
      data: {
        ...this.mapper.ownerColumnsOf(owner),
        title,
        epicKey,
        createEpic,
        documentationProjectId,
        projects: { create: projectIds.map((projectId) => ({ projectId })) },
        messages: { create: { role: 'user', content: brief } },
      },
      select: { id: true },
    });
    return plan.id;
  }

  async createImported({
    owner,
    title,
    epicKey,
    projectId,
    brief,
    ticket,
    at,
  }: NewImportedPlan): Promise<string> {
    const plan = await this.prisma.plan.create({
      data: {
        ...this.mapper.ownerColumnsOf(owner),
        title,
        epicKey,
        createEpic: false,
        status: 'published',
        publishedAt: at,
        projects: { create: { projectId } },
        messages: { create: this.mapper.briefMessagesOf(brief) },
        tickets: {
          create: {
            ticketKey: ticket.ticketKey,
            branch: ticket.branch,
            type: ticket.type,
            title: ticket.title,
            impactedService: ticket.impactedService,
            storyPoints: ticket.storyPoints,
            priority: ticket.priority,
            description: ticket.description,
            projectId,
            position: 1,
            origin: 'imported',
            publishedAt: at,
          },
        },
      },
      select: { id: true },
    });
    return plan.id;
  }

  // The repository the plan publishes on stays one of its repositories: whatever the change, the
  // last statement of its transaction sets it to none when its project is no repository of the plan.
  // The plan's own update comes first, held by its owner: a plan no longer theirs fails the
  // transaction, and nothing of it is written (0).
  async change(
    owner: OwnerRef,
    id: string,
    { addProjectIds = [], removeProjectIds = [], notice, ...change }: PlanChange,
  ): Promise<number> {
    const write = this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.plan.update({ where: heldPlanWhere(owner, id), data: change });
      // The dashboard's notice waits with no run, as a human message does, for the next turn.
      for (const content of this.optional.listOf(notice)) {
        await tx.planMessage.create({ data: { planId: id, role: 'system', content, runId: null } });
      }
      // Each added once, whoever added it first; each taken out, if it is still in.
      for (const projectId of addProjectIds) {
        await tx.planProject.upsert({
          where: { planId_projectId: { planId: id, projectId } },
          create: { planId: id, projectId },
          update: {},
        });
      }
      await tx.planProject.deleteMany({
        where: { planId: id, projectId: { in: [...removeProjectIds] } },
      });
      await tx.plan.updateMany({
        where: { id, documentationProject: { is: { plans: { none: { planId: id } } } } },
        data: { documentationProjectId: null },
      });
    });
    return this.holds.held(write);
  }

  async delete({ tenantId, memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.plan.deleteMany({
      where: { id, tenantId, ownerId: memberId },
    });
    return count;
  }

  async reassign({ planId, from, to, projectIds }: PlanReassignment): Promise<number> {
    const db = this.transactions.client();
    const { count } = await db.plan.updateMany({
      where: { id: planId, tenantId: from.tenantId, ownerId: from.memberId },
      data: { ownerId: to.memberId, harnessSessionId: null },
    });
    for (const [projectId, movedTo] of projectIds) {
      await db.planProject.updateMany({
        where: { planId, projectId },
        data: { projectId: movedTo },
      });
      await db.planTicket.updateMany({
        where: { planId, projectId },
        data: { projectId: movedTo },
      });
      await db.plan.updateMany({
        where: { id: planId, documentationProjectId: projectId },
        data: { documentationProjectId: movedTo },
      });
    }
    return count;
  }
}
