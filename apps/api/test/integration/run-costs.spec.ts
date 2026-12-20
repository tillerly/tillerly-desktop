import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../../src/common/common.constants';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import { RunsService } from '../../src/runs/views/runs.service';
import { migratedDatabase, type TestDatabase, developer, tenancyOver } from './database';

// The cost totals of `GET /api/runs/costs` (`RunsService.costTotals`) on a migrated PostgreSQL
// database: today, 7 days, 30 days and ever each sum the runs that finished in them; a run without
// a cost counts in `runsToday` and adds nothing; a queued run, and one cancelled before it started,
// count nowhere; the last 7 days by
// agent, every agent named, one that ran nothing at 0. Its clock and its runs are local time at
// noon, so it holds in any time zone.
let db: TestDatabase;
let service: RunsService;
let actorId: string;
let resolverId: string;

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
    // Not reached: these tests read no session's page.
    {} as HumanActionsService,
  );
  ({ id: actorId } = await db.prisma.actor.create({
    data: { type: 'triage', name: 'Triage', description: '' },
    select: { id: true },
  }));
  ({ id: resolverId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

// A run of the triage, unless another actor is given, that started a minute before it finished at a
// moment, having cost what it cost; or one still queued.
const finishedRun = (finishedAt: Date | null, costUsd: number | null, actor = actorId) =>
  db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      actorId: actor,
      slot: 1,
      trigger: 'schedule',
      status: finishedAt ? 'succeeded' : 'queued',
      startedAt: finishedAt && new Date(finishedAt.getTime() - MINUTE_MS),
      finishedAt,
      costUsd,
    },
  });

// A run cancelled at a moment while it was queued: it never started.
const cancelledBeforeItStarted = (finishedAt: Date) =>
  db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      actorId,
      slot: 1,
      trigger: 'manual',
      status: 'cancelled',
      finishedAt,
    },
  });

describe('RunsService.costTotals: what the agents cost (GET /api/runs/costs), on a migrated PostgreSQL database', () => {
  test('Given runs finished today, this week, this month, long ago and not yet, and one cancelled before it started, when the totals are read, then each window sums the runs that finished in it, the one that never ran counted nowhere', async () => {
    // given: noon, local time, so that two hours ago is today and yesterday is not
    const now = new Date(2026, 9, 5, 12, 0, 0);
    await finishedRun(new Date(now.getTime() - 2 * HOUR_MS), 1.5);
    await finishedRun(new Date(now.getTime() - 3 * HOUR_MS), null);
    await finishedRun(new Date(now.getTime() - 3 * DAY_MS), 2);
    await finishedRun(new Date(now.getTime() - 20 * DAY_MS), 4);
    await finishedRun(new Date(now.getTime() - 60 * DAY_MS), 8);
    await finishedRun(null, null);
    await cancelledBeforeItStarted(new Date(now.getTime() - HOUR_MS));

    // when
    const totals = await service.costTotals(developer, now);

    // then: a run without a cost counts as a run today and adds nothing; one that never started is
    // no session of the day
    expect(totals).toEqual({
      todayUsd: 1.5,
      last7DaysUsd: 3.5,
      last30DaysUsd: 7.5,
      totalUsd: 15.5,
      runsToday: 2,
      byActor: { triage: 3.5, resolver: 0, planner: 0, publisher: 0 },
    });
  });

  test('Given runs of two agents this week and one before it, when the totals are read, then the last 7 days are summed by agent, every agent named, one that ran nothing at 0', async () => {
    // given: a day in the next month, after the first test's runs
    const now = new Date(2026, 11, 5, 12, 0, 0);
    await finishedRun(new Date(now.getTime() - 2 * DAY_MS), 3, resolverId);
    await finishedRun(new Date(now.getTime() - 3 * DAY_MS), 1.25, resolverId);
    await finishedRun(new Date(now.getTime() - 4 * DAY_MS), null, resolverId);
    await finishedRun(new Date(now.getTime() - HOUR_MS), 0.5);
    await finishedRun(new Date(now.getTime() - 10 * DAY_MS), 9, resolverId);

    // when
    const totals = await service.costTotals(developer, now);

    // then
    expect(totals.byActor).toEqual({ triage: 0.5, resolver: 4.25, planner: 0, publisher: 0 });
    expect(totals.last7DaysUsd).toBe(4.75);
  });
});
