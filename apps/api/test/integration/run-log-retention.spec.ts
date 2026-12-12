import { createPerson, createOrganization } from './tenant-rows';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { DAY_MS } from '../../src/common/common.constants';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { LogRetention } from '../../src/tenant-settings/tenant-settings.interface';
import { TenantSettingsMapper } from '../../src/tenant-settings/tenant-settings.mapper';
import { TenantSettingsQueriesService } from '../../src/tenant-settings/tenant-settings-queries.service';
import { PrismaTenantSettingsRepository } from '../../src/tenant-settings/prisma/prisma-tenant-settings.repository';
import { PrismaRunLogRepository } from '../../src/runs/prisma/prisma-run-log.repository';
import { RunLogMapper } from '../../src/runs/run-log.mapper';
import type { ExpiredLogs } from '../../src/runs/retention/retention.interface';
import { RunLogRetentionService } from '../../src/runs/retention/run-log-retention.service';
import { LogRetentionUtils } from '../../src/runs/retention/utils/log-retention.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { TenantLoopUtils } from '../../src/tenancy/utils/tenant-loop.utils';
import { developer, migratedDatabase, tenantSettingsOver, type TestDatabase } from './database';

// The log retention (D119): `RunLogRetentionService` over the real repositories on a migrated
// PostgreSQL database, two organizations. A log past the retention deleted and its run marked, a
// younger one kept, both rows kept; a queued or running run never expired; each organization held
// to its own retention; a retention shortened applied at the next tick; batch after batch until
// none is left; a tick run again changing nothing, the date of the deletion kept.
let db: TestDatabase;
let actorId: string;
let other: OwnerRef;

// The expired logs a batch at a time of one run: the loop's going on past a full batch, seen with three.
class OneRunBatches extends LogRetentionUtils {
  expiredOf(retention: LogRetention, now: Date): ExpiredLogs {
    return { ...super.expiredOf(retention, now), limit: 1 };
  }
}

const retentionOver = (utils: LogRetentionUtils = new LogRetentionUtils()) =>
  new RunLogRetentionService(
    new TenantSettingsQueriesService(
      new PrismaTenantSettingsRepository(db.prisma, db.transactions, new TenantSettingsMapper()),
    ),
    new PrismaRunLogRepository(db.prisma, db.transactions, new RunLogMapper()),
    utils,
    new TenantLoopUtils(),
    new ErrorUtils(),
  );

// A run of the owner, finished that many days ago (or not finished), with two lines of log.
const runOf = async (
  owner: OwnerRef,
  finishedDaysAgo: number | null,
  status: 'queued' | 'running' | 'succeeded' | 'failed' = 'succeeded',
): Promise<string> => {
  const finishedAt =
    finishedDaysAgo === null ? null : new Date(Date.now() - finishedDaysAgo * DAY_MS);
  const { id } = await db.prisma.run.create({
    data: { ...owner, actorId, slot: 1, trigger: 'manual', status, finishedAt },
    select: { id: true },
  });
  await db.prisma.runLog.createMany({
    data: [1, 2].map((seq) => ({ runId: id, seq, kind: 'text' as const, message: `line ${seq}` })),
  });
  return id;
};

// What is left of a run's log: its lines, and whether it is marked deleted.
const logOf = async (runId: string) => {
  const { logRemovedAt } = await db.prisma.run.findUniqueOrThrow({
    where: { id: runId },
    select: { logRemovedAt: true },
  });
  return {
    lines: await db.prisma.runLog.count({ where: { runId } }),
    deleted: logRemovedAt !== null,
  };
};

const KEPT = { lines: 2, deleted: false };
const DELETED = { lines: 0, deleted: true };

const retainFor = (owner: OwnerRef, logRetentionDays: number) =>
  tenantSettingsOver(db.prisma, db.transactions).update(owner, { logRetentionDays });

beforeAll(async () => {
  db = await migratedDatabase();
  ({ id: actorId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
  await createOrganization(db.prisma, { id: 'organization-other', name: 'Other' });
  await tenantSettingsOver(db.prisma, db.transactions).ensureFor('organization-other');
  const user = await createPerson(db.prisma, { email: 'ada@other.example', name: 'Ada' });
  const member = await db.prisma.member.create({
    data: {
      tenantId: 'organization-other',
      tenantKind: 'organization',
      userId: user.id,
      role: 'admin',
    },
    select: { id: true },
  });
  other = { tenantId: 'organization-other', memberId: member.id };
}, 60_000);

beforeEach(async () => {
  await db.prisma.run.deleteMany({});
  await retainFor(developer, 30);
  await retainFor(other, 365);
});

afterAll(async () => {
  await db.close();
});

describe('The log retention, on a migrated PostgreSQL database (D119)', () => {
  test('Given a retention of 30 days, when the loop runs, then the log of a run finished 31 days ago is deleted and its run marked, one finished 29 days ago is kept', async () => {
    const expired = await runOf(developer, 31);
    const recent = await runOf(developer, 29);

    await retentionOver().expire();

    expect(await logOf(expired)).toEqual(DELETED);
    expect(await logOf(recent)).toEqual(KEPT);
    expect(await db.prisma.run.count()).toBe(2);
  });

  test('Given a queued run, and a running one with an old date, when the loop runs, then their logs are kept: only a finished run expires', async () => {
    const queued = await runOf(developer, null, 'queued');
    const running = await runOf(developer, 400, 'running');

    await retentionOver().expire();

    expect(await logOf(queued)).toEqual(KEPT);
    expect(await logOf(running)).toEqual(KEPT);
  });

  test("Given two organizations, when the loop runs, then each is held to its own retention: the other's year keeps a log 31 days old", async () => {
    const ours = await runOf(developer, 31);
    const theirs = await runOf(other, 31);

    await retentionOver().expire();

    expect(await logOf(ours)).toEqual(DELETED);
    expect(await logOf(theirs)).toEqual(KEPT);
  });

  test('Given a retention shortened, when the loop runs next, then the logs older than the new retention go', async () => {
    const twoDays = await runOf(other, 2);
    await retainFor(other, 1);

    await retentionOver().expire();

    expect(await logOf(twoDays)).toEqual(DELETED);
  });

  test('Given more expired runs than a batch, when the loop runs, then it goes on batch after batch until none is left', async () => {
    const runs = [
      await runOf(developer, 40),
      await runOf(developer, 50),
      await runOf(developer, 60),
    ];

    await retentionOver(new OneRunBatches()).expire();

    for (const run of runs) {
      expect(await logOf(run)).toEqual(DELETED);
    }
  });

  test('Given a log already deleted, when the loop runs again, then nothing changes: its run keeps the date it was deleted', async () => {
    const expired = await runOf(developer, 31);
    await retentionOver().expire();
    const first = await db.prisma.run.findUniqueOrThrow({
      where: { id: expired },
      select: { logRemovedAt: true },
    });

    await retentionOver().expire();

    expect(
      await db.prisma.run.findUniqueOrThrow({
        where: { id: expired },
        select: { logRemovedAt: true },
      }),
    ).toEqual(first);
  });
});
