import { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import { RunsService } from '../../src/runs/views/runs.service';
import {
  createProject,
  migratedDatabase,
  type TestDatabase,
  developer,
  tenancyOver,
  addMember,
} from './database';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The Triage page's sessions on a migrated PostgreSQL database: the triages only, newest first,
// with the bugs they filed; a triage that ended deleted, leaving the list and its log (D119), its
// cost kept in the totals; one queued or running, or already gone, not deleted; a colleague's
// refused `RUN_NOT_YOURS`, the list naming its owner to everyone.
let db: TestDatabase;
let service: RunsService;
let triageId: string;
let resolverId: string;
let projectId: string;

// A triage of the project, as it ended or still is, with what it cost.
const triage = (
  data: {
    status?: 'queued' | 'running' | 'succeeded' | 'failed';
    costUsd?: number;
    queuedAt?: Date;
  } = {},
) =>
  db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      actorId: triageId,
      slot: 1,
      projectId,
      trigger: 'manual',
      status: data.status ?? 'succeeded',
      costUsd: data.costUsd,
      queuedAt: data.queuedAt,
    },
    select: { id: true },
  });

const fileBug = (runId: string, ticketKey: string) =>
  db.prisma.humanAction.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      projectId,
      actorType: 'triage',
      slot: 1,
      ticketKey,
      runId,
      message: `groom ${ticketKey}`,
    },
  });

beforeAll(async () => {
  db = await migratedDatabase();
  const runs = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: new PrismaTransactions(
      db.prisma,
      new PrismaErrorsUtils(),
      new TransactionPauseUtils(),
    ),
  });
  service = new RunsService(
    runs.views,
    runs.viewMapper,
    tenancyOver(db.prisma).members,
    new OwnershipUtils(),
    new HumanActionsService(
      new PrismaHumanActionRepository(
        db.prisma,
        new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
        new PaginationUtils(),
        new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
        new PrismaErrorsUtils(),
        new OptionalUtils(),
        db.writer,
      ),
      new OwnershipUtils(),
    ),
  );
  projectId = (await createProject(db.prisma, 'triages')).id;
  ({ id: triageId } = await db.prisma.actor.create({
    data: { type: 'triage', name: 'Triage', description: '' },
    select: { id: true },
  }));
  ({ id: resolverId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
}, 60_000);

beforeEach(async () => {
  await db.prisma.humanAction.deleteMany();
  await db.prisma.run.deleteMany();
});

afterAll(() => db.close());

describe('The Triage page’s sessions, on a migrated PostgreSQL database', () => {
  test('Given triages and a resolver session, when the page lists them, then it has the triages only, newest first, each with the bugs it filed', async () => {
    const older = await triage({ queuedAt: new Date('2026-10-05T08:00:00Z'), costUsd: 0.4 });
    const newer = await triage({ queuedAt: new Date('2026-10-06T08:00:00Z') });
    await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        actorId: resolverId,
        slot: 1,
        projectId,
        trigger: 'manual',
      },
    });
    await fileBug(older.id, 'ACME-2');
    await fileBug(older.id, 'ACME-3');

    const { items } = await service.triages(developer, {});

    expect(items.map((item) => [item.id, item.projectName, item.bugs])).toEqual([
      [newer.id, 'triages', []],
      [older.id, 'triages', ['ACME-2', 'ACME-3']],
    ]);
  });

  test('Given a triage that ended, when it is deleted, then it leaves the list and loses its log — marked deleted (D119) —, and its cost stays in the totals', async () => {
    const { id } = await triage({ costUsd: 1.25 });
    await db.prisma.runLog.create({
      data: { runId: id, seq: 1, kind: 'text', message: 'read the logs' },
    });
    await fileBug(id, 'ACME-4');

    await service.removeTriage(developer, id);

    expect((await service.triages(developer, {})).items).toEqual([]);
    expect(await db.prisma.runLog.count({ where: { runId: id } })).toBe(0);
    const { removedAt, logRemovedAt } = await db.prisma.run.findUniqueOrThrow({
      where: { id },
      select: { removedAt: true, logRemovedAt: true },
    });
    expect(logRemovedAt).toEqual(removedAt);
    expect((await service.costTotals(developer)).totalUsd).toBeCloseTo(1.25);
    expect(await db.prisma.humanAction.count({ where: { ticketKey: 'ACME-4' } })).toBe(1);
  });

  test.each(['queued', 'running'] as const)(
    'Given a triage %s, when it is deleted, then it is refused and stays',
    async (status) => {
      const { id } = await triage({ status });

      await expect(service.removeTriage(developer, id)).rejects.toMatchObject({
        code: 'TRIAGE_STILL_ACTIVE',
      });
      expect((await service.triages(developer, {})).items).toHaveLength(1);
    },
  );

  test('Given a triage already deleted, or a session of another agent, when it is deleted, then it is not found', async () => {
    const { id } = await triage();
    await service.removeTriage(developer, id);
    const resolver = await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        actorId: resolverId,
        slot: 1,
        projectId,
        trigger: 'manual',
        status: 'succeeded',
      },
      select: { id: true },
    });

    await expect(service.removeTriage(developer, id)).rejects.toMatchObject({
      code: 'TRIAGE_NOT_FOUND',
    });
    await expect(service.removeTriage(developer, resolver.id)).rejects.toMatchObject({
      code: 'TRIAGE_NOT_FOUND',
    });
  });

  test("Given a member's triage that ended, when a colleague deletes it, then it is refused RUN_NOT_YOURS and stays with its log; the list names its owner to everyone", async () => {
    const { id } = await triage();
    const colleague = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'triage-colleague'),
    };

    await expect(service.removeTriage(colleague, id)).rejects.toMatchObject({
      code: 'RUN_NOT_YOURS',
    });

    expect(
      await db.prisma.run.findUniqueOrThrow({ where: { id }, select: { removedAt: true } }),
    ).toEqual({ removedAt: null });
    const listed = (await service.triages(colleague, {})).items.find((run) => run.id === id);
    expect(listed?.owner.id).toBe(developer.memberId);
    expect(listed?.owner.name).not.toBe('');
    expect((await service.get(colleague, id)).owner.id).toBe(developer.memberId);
  });
});
