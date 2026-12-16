import { Injectable } from '@nestjs/common';
import type { ActorType } from '../../actors/actors.types';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import {
  plannableRunSelect,
  PlannableRunMapper,
  runActorSelectOf,
  runningRunSelect,
} from '../plannable-run.mapper';
import { queuedRunSelect, RunLifecycleMapper, runStatusOfSelect } from '../run-lifecycle.mapper';
import { RunQueueRepository } from '../queue/run-queue.repository';
import type {
  PlannableRun,
  RunActor,
  RunReassignment,
  ReportedRunHash,
  RunningRun,
  RunStatusOf,
} from '../runs.interface';
import type {
  ActiveSessionRef,
  ActiveSlotQuery,
  OwnedRun,
  SlotLoad,
} from '../queue/queue.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { TicketRef } from '../../work/work.interface';
import { ACTIVE, queuedOf, runningOf } from './prisma-run.queries';
import type { QueuedRunView } from '../runs.types';

// The Prisma implementation of `RunQueueRepository`: the queue's reads — the actor for a member, a
// slot's session, the queued runs with what their preparation reads, the runs a cancel or a hello
// reaches — and a Reassign's move of the queued runs, each write holding what it moves (D59).
@Injectable()
export class PrismaRunQueueRepository extends RunQueueRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plannable: PlannableRunMapper,
    private readonly lifecycle: RunLifecycleMapper,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  // The member's own resolvers are read from their settings, which Settings writes: a read.
  async findActor(type: ActorType, { tenantId, memberId }: OwnerRef): Promise<RunActor | null> {
    const db = this.transactions.client();
    const [row, settings] = await Promise.all([
      db.actor.findUnique({ where: { type }, select: runActorSelectOf(tenantId) }),
      db.memberSettings.findUnique({
        where: { memberId },
        select: { resolverSlots: true },
      }),
    ]);
    return row && this.plannable.toActor(row, row.configurations, settings?.resolverSlots ?? null);
  }

  async findActiveOnSlot({
    actorId,
    slot,
    projectId,
  }: ActiveSlotQuery): Promise<ActiveSessionRef | null> {
    const row = await this.prisma.run.findFirst({
      where: {
        actorId,
        slot,
        projectId,
        status: ACTIVE,
        planTicketId: null,
        followUpTicketId: null,
      },
      select: { id: true, trigger: true, queuedAt: true, startedAt: true },
    });
    return row && { id: row.id, trigger: row.trigger, since: row.startedAt ?? row.queuedAt };
  }

  async findQueuedTurn(
    { tenantId, memberId }: OwnerRef,
    planId: string,
    actorId: string,
  ): Promise<QueuedRunView | null> {
    const row = await this.prisma.run.findFirst({
      where: { tenantId, memberId, planId, actorId, status: 'queued' },
      select: queuedRunSelect,
    });
    return row && this.lifecycle.toQueued(row);
  }

  async hasActiveForPlan(
    { tenantId, memberId }: OwnerRef,
    planId: string,
    actorId: string,
  ): Promise<boolean> {
    return (
      (await this.prisma.run.findFirst({
        where: { tenantId, memberId, planId, actorId, status: ACTIVE },
        select: { id: true },
      })) !== null
    );
  }

  async findActiveForPlanTicket(
    { tenantId, memberId }: OwnerRef,
    planTicketId: string,
  ): Promise<QueuedRunView | null> {
    const row = await this.prisma.run.findFirst({
      where: { tenantId, memberId, planTicketId, status: ACTIVE },
      select: queuedRunSelect,
    });
    return row && this.lifecycle.toQueued(row);
  }

  // The member's own resolvers only (D58): a colleague's resolver 2 is not theirs.
  async loadBySlot({ tenantId, memberId }: OwnerRef, actorId: string): Promise<SlotLoad[]> {
    const groups = await this.transactions.client().run.groupBy({
      by: ['slot'],
      where: { tenantId, memberId, actorId, status: ACTIVE },
      _count: true,
    });
    return groups.map((group) => ({ slot: group.slot, count: group._count }));
  }

  async queued(): Promise<PlannableRun[]> {
    const rows = await this.prisma.run.findMany({
      where: { status: 'queued' },
      select: plannableRunSelect,
      orderBy: { queuedAt: 'asc' },
    });
    return rows.map((row) => this.plannable.toPlannable(row));
  }

  // Each write holds what it moves: the runs still queued and the old owner's, by project — a plan's
  // turn works on none, and keeps none — then the ones now the new owner's, each on its slot.
  async reassignQueued({ from, to, projectIds, slots }: RunReassignment): Promise<void> {
    const db = this.transactions.client();
    const moving = { ...queuedOf(from), id: { in: [...slots.keys()] } };
    for (const [projectId, movedTo] of projectIds) {
      await db.run.updateMany({
        where: { ...moving, projectId },
        data: { memberId: to.memberId, projectId: movedTo },
      });
    }
    await db.run.updateMany({
      where: { ...moving, projectId: null },
      data: { memberId: to.memberId },
    });
    for (const [id, slot] of slots) {
      await db.run.updateMany({ where: { ...queuedOf(to), id }, data: { slot } });
    }
  }

  async ownersOfRunning(): Promise<OwnerRef[]> {
    return this.prisma.run.findMany({
      where: { status: 'running' },
      distinct: ['tenantId', 'memberId'],
      select: { tenantId: true, memberId: true },
    });
  }

  async runningOf(owners: readonly OwnerRef[]): Promise<OwnedRun[]> {
    const rows = await this.prisma.run.findMany({
      where: runningOf(owners),
      select: { id: true, tenantId: true, memberId: true },
    });
    return rows.map(({ id, tenantId, memberId }) => ({ id, owner: { tenantId, memberId } }));
  }

  async findRunning(
    owners: readonly OwnerRef[],
    reported: readonly ReportedRunHash[],
  ): Promise<RunningRun[]> {
    const rows = await this.prisma.run.findMany({
      // Of the runs reported only — none reported, none found: an empty OR nested in an AND would
      // match every row —, of the person's members, each with its own token's hash.
      where: {
        status: 'running',
        id: { in: reported.map(({ runId }) => runId) },
        AND: [
          { OR: owners.map(({ tenantId, memberId }) => ({ tenantId, memberId })) },
          { OR: reported.map(({ runId, runTokenHash }) => ({ id: runId, runTokenHash })) },
        ],
      },
      select: runningRunSelect,
    });
    return rows.map((row) => this.plannable.toRunning(row));
  }

  async findStatus({ tenantId }: TenantRef, id: string): Promise<RunStatusOf | null> {
    const row = await this.prisma.run.findUnique({
      where: { id, tenantId },
      select: runStatusOfSelect,
    });
    return row && this.lifecycle.toStatusOf(row);
  }

  async activeIdsOfPlan({ tenantId, memberId }: OwnerRef, planId: string): Promise<string[]> {
    const rows = await this.prisma.run.findMany({
      where: {
        tenantId,
        memberId,
        OR: [{ planId }, { planTicket: { planId } }],
        status: ACTIVE,
      },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async activeIdsOfPlanTicket({ tenantId }: TenantRef, planTicketId: string): Promise<string[]> {
    const rows = await this.prisma.run.findMany({
      where: { tenantId, planTicketId, status: ACTIVE },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async activeIdsOfTicket({ tenantId, memberId }: OwnerRef, { key }: TicketRef): Promise<string[]> {
    // The ticket of its key in the organization (D61), on whichever project it is held.
    const ticket = { tenantId, key };
    const rows = await this.prisma.run.findMany({
      where: {
        tenantId,
        memberId,
        status: ACTIVE,
        OR: [
          { followUpTicket: ticket },
          { planTicketId: null, followUpTicketId: null, tickets: { some: { ticket } } },
        ],
      },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }
}
