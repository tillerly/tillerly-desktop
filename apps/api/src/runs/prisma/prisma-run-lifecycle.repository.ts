import { Injectable } from '@nestjs/common';
import type { NewDomainEvent } from '../../domain-events/domain-events.interface';
import { PrismaDomainEventWriter } from '../../domain-events/prisma/prisma-domain-event.writer';
import type { DomainEventTransaction } from '../../domain-events/prisma/prisma-domain-event.types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { queuedRunSelect, runEventSelect, RunLifecycleMapper } from '../run-lifecycle.mapper';
import { RunLifecycleRepository } from '../run-lifecycle.repository';
import { QUEUE_FOLLOW_UP_ATTEMPTS } from '../runs.constants';
import type {
  NewFollowUp,
  NewRun,
  RunBlock,
  RunEnd,
  RunInterruption,
  RunOutcome,
  RunStart,
} from '../runs.interface';
import type { RunEventName, RunFinishWrite, RunStartWrite, QueuedRunView } from '../runs.types';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { ACTIVE, NOT_PAUSED } from './prisma-run.queries';

// The Prisma implementation of `RunLifecycleRepository`: every status write of a run — create,
// queue a follow-up, start, finish, cancel, interrupt, the blocked reason, the conversation id —,
// each announced in the outbox, in the write's own transaction.
//
// Two partial unique indexes answer the collisions: `createOnFreeSlot` answers null on a slot's
// own session (`runs_one_active_per_slot_key`), `queueFollowUp` the ticket's queued follow-up
// (`runs_one_queued_follow_up_per_ticket`, D60).
@Injectable()
export class PrismaRunLifecycleRepository extends RunLifecycleRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: RunLifecycleMapper,
    private readonly outbox: PrismaDomainEventWriter,
    private readonly errors: PrismaErrorsUtils,
    private readonly optional: OptionalUtils,
  ) {
    super();
  }

  async create(run: NewRun): Promise<QueuedRunView> {
    return this.outbox.transaction(async (tx) => {
      const row = await tx.run.create({
        data: this.mapper.toCreateData(run),
        select: queuedRunSelect,
      });
      return {
        value: this.mapper.toQueued(row),
        events: await this.runEvents(tx, 'RunQueued', [row.id]),
      };
    });
  }

  // The collision answered by the follow-up that holds the index; one that started between the two
  // statements no longer holds it, and the follow-up is queued again — up to QUEUE_FOLLOW_UP_ATTEMPTS
  // times, each lost to a follow-up that starts as another is queued.
  async queueFollowUp(run: NewFollowUp): Promise<QueuedRunView> {
    return this.queueFollowUpWithin(run, QUEUE_FOLLOW_UP_ATTEMPTS);
  }

  async createOnFreeSlot(run: NewRun): Promise<QueuedRunView | null> {
    return this.create(run).catch((error: unknown) =>
      this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
    );
  }

  async cancel({ tenantId }: TenantRef, id: string, reason: string, at: Date): Promise<void> {
    await this.endWhere(
      { id, tenantId, status: ACTIVE },
      { status: 'cancelled', finishedAt: at, error: reason },
    );
  }

  async cancelOwn(
    { tenantId, memberId }: OwnerRef,
    id: string,
    reason: string,
    at: Date,
  ): Promise<void> {
    await this.endWhere(
      { id, tenantId, memberId, status: ACTIVE },
      { status: 'cancelled', finishedAt: at, error: reason },
    );
  }

  async markInterrupted(
    { tenantId, memberId }: OwnerRef,
    { reason, at }: RunInterruption,
    keep: readonly string[],
  ): Promise<number> {
    return this.endWhere(
      { tenantId, memberId, status: 'running', id: { notIn: [...keep] } },
      { status: 'failed', finishedAt: at, error: reason },
    );
  }

  // The run still queued, and its reason another — SQL's <> leaves NULL out, so a run waiting for the
  // first time is named apart: only the run this write changed is announced.
  async block(id: string, { reason, code }: RunBlock): Promise<void> {
    await this.outbox.transaction(async (tx) => {
      const { count } = await tx.run.updateMany({
        where: {
          id,
          status: 'queued',
          OR: [{ blockedReason: null }, { blockedReason: { not: reason } }],
        },
        data: { blockedReason: reason, blockedCode: code },
      });
      // A run waiting for the same reason, stored with no code: its code written, nothing announced
      // — its reason did not change.
      await tx.run.updateMany({
        where: {
          id,
          status: 'queued',
          blockedReason: reason,
          OR: [{ blockedCode: null }, { blockedCode: { not: code } }],
        },
        data: { blockedCode: code },
      });
      const rows = await tx.run.findMany({
        where: { id: { in: [id].slice(0, count) } },
        select: runEventSelect,
      });
      return { value: undefined, events: rows.map((row) => this.mapper.toRunBlocked(row, code)) };
    });
  }

  async unblock(id: string): Promise<void> {
    await this.prisma.run.updateMany({
      where: { id, status: 'queued', blockedReason: { not: null } },
      data: { blockedReason: null, blockedCode: null },
    });
  }

  async start(
    id: string,
    { owner, startedAt, harnessKey, harnessVersion, prompt, model, runTokenHash }: RunStart,
  ): Promise<RunStartWrite> {
    return this.outbox.transaction(async (tx) => {
      const { count } = await tx.run.updateMany({
        where: { AND: [{ id, status: 'queued', memberId: owner.memberId }, NOT_PAUSED] },
        data: {
          status: 'running',
          startedAt,
          blockedReason: null,
          blockedCode: null,
          harnessKey,
          harnessVersion,
          // The prompt it runs; custom_prompt is the first version's, no longer written.
          promptVersionId: prompt.versionId,
          corePromptRevision: prompt.coreRevision,
          defaultInstructionsRevision: prompt.defaultInstructionsRevision,
          model,
          runTokenHash,
        },
      });
      // Only the run this write started is announced: none when it was no longer queued.
      return {
        value: count === 1 ? 'started' : 'not_queued',
        events: await this.runEvents(tx, 'RunStarted', [id].slice(0, count)),
      };
    });
  }

  async setSessionId(id: string, sessionId: string): Promise<void> {
    await this.prisma.run.update({ where: { id }, data: { sessionId } });
  }

  async setUnattended(id: string, reason: string | null): Promise<void> {
    await this.prisma.run.updateMany({
      where: { id, status: 'running' },
      data: { blockedReason: reason },
    });
  }

  async finish(id: string, outcome: RunOutcome): Promise<RunFinishWrite> {
    return this.outbox.transaction(async (tx) => {
      const { count } = await tx.run.updateMany({
        where: { id, status: 'running' },
        data: this.mapper.toFinishData(outcome),
      });
      // The tools its harness denied, the destinations of its commands (D133) and the folders it was
      // refused (D206), with the ending they belong to.
      await tx.runPermissionDenial.createMany({
        data: this.optional.itemsWhen(
          count === 1,
          this.mapper.toDenialRows(id, outcome.permissionDenials),
        ),
      });
      await tx.runHost.createMany({
        data: this.optional.itemsWhen(count === 1, this.mapper.toHostRows(id, outcome.sandbox)),
      });
      await tx.runRefusedFolder.createMany({
        data: this.optional.itemsWhen(
          count === 1,
          this.mapper.toRefusedFolderRows(id, outcome.refusedFolders),
        ),
      });
      // A run cancelled meanwhile keeps its ending, and its RunFinished is not announced twice.
      return {
        value: count === 1 ? 'recorded' : 'not_running',
        events: await this.runEvents(tx, 'RunFinished', [id].slice(0, count)),
      };
    });
  }

  private async queueFollowUpWithin(run: NewFollowUp, attempts: number): Promise<QueuedRunView> {
    return this.create(run).catch(async (error: unknown) =>
      this.errors.isUniqueViolation(error) && attempts > 1
        ? ((await this.queuedFollowUpOf(run)) ?? this.queueFollowUpWithin(run, attempts - 1))
        : Promise.reject(error),
    );
  }

  private async queuedFollowUpOf({
    owner: { tenantId },
    followUpTicketId,
  }: NewFollowUp): Promise<QueuedRunView | null> {
    const row = await this.prisma.run.findFirst({
      where: { tenantId, followUpTicketId, status: 'queued' },
      select: queuedRunSelect,
    });
    return row && this.mapper.toQueued(row);
  }

  // Ends every run the condition matches, and announces each as RunFinished: the ids are read in
  // the transaction, and only the runs this write ended are announced.
  private async endWhere(where: Prisma.RunWhereInput, end: RunEnd): Promise<number> {
    return this.outbox.transaction(async (tx) => {
      const ids = (await tx.run.findMany({ where, select: { id: true } })).map((row) => row.id);
      const { count } = await tx.run.updateMany({
        where: { AND: [where, { id: { in: ids } }] },
        data: end,
      });
      const ended = await tx.run.findMany({
        where: { id: { in: ids }, status: end.status, finishedAt: end.finishedAt },
        select: { id: true },
      });
      return {
        value: count,
        events: await this.runEvents(
          tx,
          'RunFinished',
          ended.map((row) => row.id),
        ),
      };
    });
  }

  private async runEvents(
    tx: DomainEventTransaction,
    name: RunEventName,
    ids: string[],
  ): Promise<NewDomainEvent[]> {
    const rows = await tx.run.findMany({ where: { id: { in: ids } }, select: runEventSelect });
    return rows.map((row) => this.mapper.toRunEvent(name, row));
  }
}
