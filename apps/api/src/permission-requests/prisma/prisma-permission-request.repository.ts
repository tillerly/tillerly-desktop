import { Injectable } from '@nestjs/common';
import type {
  PermissionAnswer,
  PermissionAnswered,
} from '@tillerly/runner/protocol/policies/policies.types';
import { assertFound } from '../../common/assert';
import { PrismaDomainEventWriter } from '../../domain-events/prisma/prisma-domain-event.writer';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import type { PrismaTransactionClient } from '../../prisma/prisma.types';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import {
  answeredPermissionSelect,
  PermissionRequestMapper,
  permissionRequestSelect,
} from '../permission-request.mapper';
import { PermissionRequestRepository } from '../permission-request.repository';
import {
  ANSWERED_STATUSES,
  ONE_PENDING_PERMISSION_REQUEST,
  PERMISSION_REQUEST_KEY,
} from '../permission-requests.constants';
import { PermissionRequestSessionEnded } from '../permission-requests.errors';
import type {
  NewPermissionRequest,
  PermissionRequestRecord,
  RefusedAsk,
} from '../permission-requests.interface';
import type { PermissionAskOutcome, PermissionRequestsQuery } from '../permission-requests.types';
import { runningRunOwnerRowsSchema } from '../permission-requests.validators';
import {
  ANY_STATUS,
  LISTED_RUN_OF_STATUS,
  PENDING_ON_A_RUNNING_RUN,
} from './prisma-permission-request.queries';

// The Prisma implementation of `PermissionRequestRepository` (D154), over `permission_requests`: a
// request inserted while its run runs — the run locked FOR SHARE, a refused insert read by what
// refused it —, the pending ones listed while their run runs, an answer guarded whole in its write,
// the requests of a run closed at its end, and the answered ones of some runs.
@Injectable()
export class PrismaPermissionRequestRepository extends PermissionRequestRepository {
  // What a refused insert means, by what refused it: the first that matches; another failure is
  // thrown as it is.
  private readonly refusedAsks: readonly RefusedAsk[] = [
    {
      refused: (error) => this.errors.isUniqueViolationOf(error, PERMISSION_REQUEST_KEY),
      outcome: 'known',
    },
    {
      refused: (error) => this.errors.isUniqueViolationOf(error, ONE_PENDING_PERMISSION_REQUEST),
      outcome: 'pending_already',
    },
    { refused: (error) => error instanceof PermissionRequestSessionEnded, outcome: 'run_ended' },
  ];

  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly outbox: PrismaDomainEventWriter,
    private readonly mapper: PermissionRequestMapper,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  // The run is read in the transaction, running — its organization and member are the request's —,
  // locked FOR SHARE: the UPDATE that ends it waits for this transaction, so that its RunFinished's
  // close sees the request; a run whose end is written first is not read (run_ended) — under
  // Serializable, one whose end commits while the read waits is a conflict, run again
  // (PrismaTransactions). Then the request is inserted and announced: its id the Runner's (the primary
  // key: a post sent again), one pending by run, kind and target (permission_requests_one_pending).
  // The transaction undone, the refusal is read by what refused it.
  add(input: NewPermissionRequest): Promise<PermissionAskOutcome> {
    return this.outbox
      .transaction(async (tx) => {
        const run = assertFound(
          await this.runningOwnerOf(tx, input.runId),
          () => new PermissionRequestSessionEnded(input.asked.id),
        );
        const row = await tx.permissionRequest.create({
          data: this.mapper.toData(input, run),
          select: permissionRequestSelect,
        });
        return {
          value: 'added' as const,
          events: [this.mapper.toAsked(this.mapper.toRecord(row), run)],
        };
      })
      .catch((error: unknown) => this.outcomeOf(error));
  }

  // A pending request is listed only while its run runs: one its run's end has not closed yet is no
  // longer answered.
  async list(
    { memberId }: OwnerRef,
    { status, runId }: PermissionRequestsQuery,
  ): Promise<PermissionRequestRecord[]> {
    const rows = await this.prisma.permissionRequest.findMany({
      where: { memberId, status, runId, run: LISTED_RUN_OF_STATUS[status ?? ANY_STATUS] },
      select: permissionRequestSelect,
      orderBy: [{ askedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async find({ tenantId }: TenantRef, id: string): Promise<PermissionRequestRecord | null> {
    const row = await this.transactions.client().permissionRequest.findFirst({
      where: { id, tenantId },
      select: permissionRequestSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async findPending({ tenantId }: TenantRef, id: string): Promise<PermissionRequestRecord | null> {
    const row = await this.prisma.permissionRequest.findFirst({
      where: { AND: [{ id, tenantId }, PENDING_ON_A_RUNNING_RUN] },
      select: permissionRequestSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async countPending({ tenantId, memberId }: OwnerRef): Promise<number> {
    return this.prisma.permissionRequest.count({
      where: { AND: [{ tenantId, memberId }, PENDING_ON_A_RUNNING_RUN] },
    });
  }

  // The answer's guard, whole, in the write: its member's, pending, its run running.
  async answer(
    { tenantId, memberId }: OwnerRef,
    id: string,
    answer: PermissionAnswer,
    at: Date,
  ): Promise<number> {
    const { count } = await this.transactions.client().permissionRequest.updateMany({
      where: { AND: [{ id, tenantId, memberId }, PENDING_ON_A_RUNNING_RUN] },
      data: this.mapper.toAnswerData(answer, at),
    });
    return count;
  }

  async closeOfRun({ tenantId }: TenantRef, runId: string): Promise<number> {
    const { count } = await this.prisma.permissionRequest.updateMany({
      where: { runId, tenantId, status: 'pending' },
      data: { status: 'closed' },
    });
    return count;
  }

  async answeredOfRuns(
    { tenantId, memberId }: OwnerRef,
    runIds: readonly string[],
  ): Promise<PermissionAnswered[]> {
    const rows = await this.prisma.permissionRequest.findMany({
      where: {
        tenantId,
        memberId,
        runId: { in: Array.from(runIds) },
        status: { in: Array.from(ANSWERED_STATUSES) },
        run: { status: 'running' },
      },
      select: answeredPermissionSelect,
      orderBy: [{ answeredAt: 'asc' }, { id: 'asc' }],
    });
    return rows.flatMap((row) => this.mapper.toAnswered(row));
  }

  // The run's organization and member while it runs, its row locked until this transaction ends;
  // null when it runs no longer.
  private async runningOwnerOf(
    tx: PrismaTransactionClient,
    runId: string,
  ): Promise<OwnerRef | null> {
    const rows: unknown = await tx.$queryRaw`
      SELECT tenant_id, member_id FROM runs
      WHERE id = ${runId} AND status = 'running'
      FOR SHARE`;
    return (
      runningRunOwnerRowsSchema.parse(rows).map((row) => this.mapper.toRunOwner(row))[0] ?? null
    );
  }

  private outcomeOf(error: unknown): Promise<PermissionAskOutcome> {
    const refused = this.refusedAsks.find((ask) => ask.refused(error));
    return refused ? Promise.resolve(refused.outcome) : Promise.reject(error);
  }
}
