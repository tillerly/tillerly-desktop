import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { DEFAULT_PROMPT } from '../runs/run-prompt-fixtures';
import { migratedDatabase, type TestDatabase, developer } from './database';
import type { CurrentMember } from '../../src/members/members.interface';

// The status writes of a run and their events, on a migrated PostgreSQL database: a run moves only
// from the status it is in — started and finished announced once each, a run cancelled while
// dispatched never started, a running run cancelled before its outcome keeping `cancelled` —; why
// a queued run waits (`block`, D150) written and announced once per change with its code and never
// its reason, once for several passes at once, nothing on a run started or cancelled since, a code
// outside the closed list refused by PostgreSQL; and a run queued for the member signed in written
// with the two ids of its owner.
let db: TestDatabase;
let runs: RunRepositories;
let actorId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  runs = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: new PrismaTransactions(
      db.prisma,
      new PrismaErrorsUtils(),
      new TransactionPauseUtils(),
    ),
  });
  ({ id: actorId } = await db.prisma.actor.create({
    data: { type: 'triage', name: 'Triage', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

const queuedRun = () =>
  db.prisma.run.create({
    data: { ...developer, actorId, slot: 1, trigger: 'manual' },
    select: { id: true },
  });

// The run events the outbox holds for one run, oldest first: name and status.
const eventsOf = async (runId: string) =>
  (await db.outbox.pending(0, 1000)).flatMap(({ event }) =>
    event && 'runId' in event.payload && event.payload.runId === runId
      ? [`${event.name}:${event.payload.status}`]
      : [],
  );

const statusOf = async (id: string) =>
  (await db.prisma.run.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;

const START = {
  owner: developer,
  startedAt: new Date(),
  harnessKey: 'claude',
  harnessVersion: null,
  prompt: DEFAULT_PROMPT,
  model: 'sonnet',
  runTokenHash: 'a1b2c3',
};
const SUCCEEDED = {
  status: 'succeeded' as const,
  finishedAt: new Date(),
  durationMs: 1000,
  numTurns: 3,
  costUsd: null,
  summary: 'done',
  error: null,
  failureKind: null,
  permissionDenials: null,
  sandbox: null,
  refusedFolders: [],
};

describe('The status of a run moves only from the status it is in, on a migrated PostgreSQL database', () => {
  test('Given a queued run, when it is started and finished, then each move is written and announced once', async () => {
    // given
    const { id } = await queuedRun();

    // when
    const started = await runs.lifecycle.start(id, START);
    const finished = await runs.lifecycle.finish(id, SUCCEEDED);

    // then
    expect({ started, finished, status: await statusOf(id) }).toEqual({
      started: 'started',
      finished: 'recorded',
      status: 'succeeded',
    });
    expect(await eventsOf(id)).toEqual(['RunStarted:running', 'RunFinished:succeeded']);
  });

  test('Given a run cancelled while it was dispatched, when the dispatch starts it, then it stays cancelled and nothing more is announced', async () => {
    // given
    const { id } = await queuedRun();
    await runs.lifecycle.cancel(developer, id, 'Cancelled from the dashboard', new Date());

    // when
    const started = await runs.lifecycle.start(id, START);

    // then
    expect({ started, status: await statusOf(id) }).toEqual({
      started: 'not_queued',
      status: 'cancelled',
    });
    expect(await eventsOf(id)).toEqual(['RunFinished:cancelled']);
  });

  test('Given a running run cancelled before its process ended, when its outcome is recorded, then it stays cancelled and RunFinished is not announced twice', async () => {
    // given
    const { id } = await queuedRun();
    await runs.lifecycle.start(id, START);
    await runs.lifecycle.cancel(developer, id, 'Cancelled from the dashboard', new Date());

    // when
    const finished = await runs.lifecycle.finish(id, SUCCEEDED);

    // then
    expect({ finished, status: await statusOf(id) }).toEqual({
      finished: 'not_running',
      status: 'cancelled',
    });
    expect(await eventsOf(id)).toEqual(['RunStarted:running', 'RunFinished:cancelled']);
  });
});

// The codes of the RunBlocked the outbox holds for one run, oldest first.
const blocksOf = async (runId: string) =>
  (await db.outbox.pending(0, 1000)).flatMap(({ event }) =>
    event?.name === 'RunBlocked' && event.payload.runId === runId ? [event.payload.code] : [],
  );

const reasonOf = async (id: string) =>
  (await db.prisma.run.findUniqueOrThrow({ where: { id }, select: { blockedReason: true } }))
    .blockedReason;

const OFFLINE = {
  reason: "Dora's machine (MacBook) is offline: open Tillerly Desktop on it",
  code: 'runner_offline' as const,
};
const NO_MODEL = { reason: 'The harness has no default model', code: 'other' as const };

describe('Why a queued run waits is written and announced once per change (D150), on a migrated PostgreSQL database', () => {
  test('Given a queued run, when it is blocked, blocked again for the same reason, then for another, then the first again, then each change is written and announced with its code', async () => {
    // given
    const { id } = await queuedRun();

    // when
    await runs.lifecycle.block(id, OFFLINE);
    await runs.lifecycle.block(id, OFFLINE);
    await runs.lifecycle.block(id, NO_MODEL);
    await runs.lifecycle.block(id, OFFLINE);

    // then
    expect(await reasonOf(id)).toBe(OFFLINE.reason);
    expect(await blocksOf(id)).toEqual(['runner_offline', 'other', 'runner_offline']);
  });

  test('Given a queued run, when it is blocked, waits since before its code was kept, is unblocked, then started, then its code goes with its reason: written, filled in silence, cleared', async () => {
    // given
    const { id } = await queuedRun();
    const codeOf = async () =>
      (await db.prisma.run.findUniqueOrThrow({ where: { id }, select: { blockedCode: true } }))
        .blockedCode;

    // when, then: blocked, its code with its reason
    await runs.lifecycle.block(id, OFFLINE);
    expect(await codeOf()).toBe('runner_offline');
    // a run held before the codes were kept on it: its reason kept, no code; held again for the same reason, its code
    // written, nothing announced again
    await db.prisma.run.update({ where: { id }, data: { blockedCode: null } });
    await runs.lifecycle.block(id, OFFLINE);
    expect(await codeOf()).toBe('runner_offline');
    expect(await blocksOf(id)).toEqual(['runner_offline']);
    // unblocked: both cleared
    await runs.lifecycle.unblock(id);
    expect({ reason: await reasonOf(id), code: await codeOf() }).toEqual({
      reason: null,
      code: null,
    });
    // blocked, then started: both cleared by the start
    await runs.lifecycle.block(id, NO_MODEL);
    await runs.lifecycle.start(id, START);
    expect({ reason: await reasonOf(id), code: await codeOf() }).toEqual({
      reason: null,
      code: null,
    });
  });

  test('Given a code outside the closed list, or a code with no reason, when it is written, then PostgreSQL refuses it', async () => {
    const { id } = await queuedRun();
    await expect(
      db.prisma.run.update({ where: { id }, data: { blockedReason: 'Why', blockedCode: 'lunch' } }),
    ).rejects.toThrow();
    await expect(
      db.prisma.run.update({ where: { id }, data: { blockedCode: 'other' } }),
    ).rejects.toThrow();
  });

  test('Given a queued run blocked by several passes at once for the same reason, when they all write, then it is announced once', async () => {
    // given
    const { id } = await queuedRun();

    // when
    await Promise.allSettled(Array.from({ length: 5 }, () => runs.lifecycle.block(id, OFFLINE)));

    // then
    expect(await blocksOf(id)).toEqual(['runner_offline']);
  });

  test('Given a run started or cancelled since the pass read it, when it is blocked, then nothing is written nor announced', async () => {
    // given
    const started = await queuedRun();
    await runs.lifecycle.start(started.id, START);
    const cancelled = await queuedRun();
    await runs.lifecycle.cancel(
      developer,
      cancelled.id,
      'Cancelled from the dashboard',
      new Date(),
    );

    // when
    await runs.lifecycle.block(started.id, OFFLINE);
    await runs.lifecycle.block(cancelled.id, OFFLINE);

    // then
    expect([await reasonOf(started.id), await reasonOf(cancelled.id)]).toEqual([null, null]);
    expect([await blocksOf(started.id), await blocksOf(cancelled.id)]).toEqual([[], []]);
  });

  test('Given a blocked run that only its busy slot holds now, when it is unblocked, then its reason is cleared and nothing is announced', async () => {
    // given
    const { id } = await queuedRun();
    await runs.lifecycle.block(id, OFFLINE);

    // when
    await runs.lifecycle.unblock(id);

    // then
    expect(await reasonOf(id)).toBeNull();
    expect(await blocksOf(id)).toEqual(['runner_offline']);
  });

  test('Given a blocked run, when its event is read back, then it carries the code and never the reason, which names the member', async () => {
    // given
    const { id } = await queuedRun();

    // when
    await runs.lifecycle.block(id, OFFLINE);

    // then
    const [stored] = (await db.outbox.pending(0, 1000)).filter(
      ({ event }) => event?.name === 'RunBlocked' && event.payload.runId === id,
    );
    expect(JSON.stringify(stored?.event)).not.toContain('Dora');
  });
});

describe('Queueing a run for the member signed in, on a migrated PostgreSQL database', () => {
  test('Given the owner handed on as the member signed in, with its user, role and teams, when a run is queued, then it is written with the two ids of its owner and announced', async () => {
    // given: what a route's @CurrentMemberOf() hands on, as Start with a plan does
    const member: CurrentMember = {
      ...developer,
      userId: 'user-development',
      tenantKind: 'organization',
      organizationRole: 'admin',
      teams: [{ teamId: 'team-development', role: 'admin' }],
    };

    // when
    const run = await runs.lifecycle.create({ owner: member, actorId, slot: 2, trigger: 'manual' });

    // then
    expect(
      await db.prisma.run.findUniqueOrThrow({
        where: { id: run.id },
        select: { tenantId: true, memberId: true },
      }),
    ).toEqual(developer);
    expect(await eventsOf(run.id)).toEqual(['RunQueued:queued']);
  });
});
