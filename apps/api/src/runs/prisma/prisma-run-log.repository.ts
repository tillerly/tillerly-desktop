import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { RunLogRepository } from '../run-log.repository';
import { FINISHED_RUN_STATUSES } from '../runs.constants';
import type { ExpiredLogs } from '../retention/retention.interface';
import type { RunLogLine } from '@tillerly/runner/protocol/runs/runs.interface';
import { RunLogMapper } from '../run-log.mapper';

// The Prisma implementation of `RunLogRepository`: writes each line of a batch at its number once,
// in one statement, reads the last number stored, and deletes the logs of a triage removed and of
// the runs past their organization's log retention (D119).
@Injectable()
export class PrismaRunLogRepository extends RunLogRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: RunLogMapper,
  ) {
    super();
  }

  // The unique (run_id, seq) index holds "once": a second write of the same number changes nothing.
  // The conflict is named (run_logs_run_id_seq_key's columns), never a bare ON CONFLICT DO NOTHING —
  // what Prisma's createMany skipDuplicates writes —, which would skip an index added later too,
  // silently (NO_SKIP_DUPLICATES). One parameter per column, whatever the batch's size.
  async appendMany(runId: string, lines: readonly RunLogLine[]): Promise<void> {
    const columns = this.mapper.toColumns(lines);
    await this.prisma.$executeRaw`
      INSERT INTO run_logs (run_id, seq, kind, message, nested, detail)
      SELECT ${runId}, line.seq, line.kind, line.message, line.nested, line.detail
      FROM UNNEST(
        ${columns.seqs}::int[],
        ${columns.kinds}::"LogKind"[],
        ${columns.messages}::text[],
        ${columns.nested}::boolean[],
        ${columns.details}::text[]
      ) AS line(seq, kind, message, nested, detail)
      ON CONFLICT (run_id, seq) DO NOTHING`;
  }

  async lastSeq(runId: string): Promise<number> {
    const last = await this.prisma.runLog.aggregate({ where: { runId }, _max: { seq: true } });
    return last._max.seq ?? 0;
  }

  async removeOfRemoved(tenantId: string, runId: string): Promise<void> {
    await this.transactions.client().runLog.deleteMany({
      where: { runId, run: { tenantId, removedAt: { not: null } } },
    });
  }

  // Serializable (PrismaTransactions): a run read here and marked by a triage's removal meanwhile makes
  // the batch run again, whole.
  async removeExpired({ tenantId, finishedBefore, at, limit }: ExpiredLogs): Promise<number> {
    return this.transactions.run(async () => {
      const client = this.transactions.client();
      const runs = await client.run.findMany({
        where: {
          tenantId,
          status: { in: [...FINISHED_RUN_STATUSES] },
          finishedAt: { lt: finishedBefore },
          logRemovedAt: null,
        },
        select: { id: true },
        orderBy: [{ finishedAt: 'asc' }, { id: 'asc' }],
        take: limit,
      });
      const ids = runs.map(({ id }) => id);
      await client.runLog.deleteMany({ where: { runId: { in: ids } } });
      const { count } = await client.run.updateMany({
        where: { id: { in: ids }, logRemovedAt: null },
        data: { logRemovedAt: at },
      });
      return count;
    });
  }
}
