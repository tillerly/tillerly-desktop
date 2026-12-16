import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';
import type { Blocked } from '../../src/runs/planning/planning.interface';
import type { RunPlannerService } from '../../src/runs/planning/run-planner.service';
import type { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import type { RunPreparation } from '../../src/runs/planning/planning.types';
import type { PlannableRun } from '../../src/runs/runs.interface';
import type { RemoteRunner } from '../../src/runs/remote-runner/remote-runner.adapter';
import type { RunnersService } from '../../src/runners/runners.service';
import { RUNNER_CONNECTING_MS } from '../../src/runners/runners.constants';
import type { SignedInUser } from '../../src/tenancy/tenancy.interface';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { RUNNER_PROTOCOL_VERSION } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { runRepositoriesOver } from '../runs/run-repositories';
import { runQueueOver } from '../runs/run-queue-fixtures';
import { remoteRunnerOver } from '../runs/remote-runner-fixtures';
import { developer, migratedDatabase, runnersOver, type TestDatabase } from './database';

// A replace of a person's Runner and why their queued session waits (D150), over a migrated
// PostgreSQL database: the replace announces a change of the person's Runner, the dispatch loop reads
// again why each of their runs waits, and the stored reason names the machine paired now — at once,
// not at the scheduler's next pass. The planner here has one rule, the real one of the Runner's wait.

let db: TestDatabase;
let actorId: string;
const developerUser: SignedInUser = { userId: DEVELOPMENT_SEED.userId };

// The two machines of the seed's member: the one replaced, and the one that replaces it.
const FIRST = 'first-machine';
const SECOND = 'second-machine';
// What the planner answers once nothing blocks the run: it stays queued, so its reason is read.
const READY = 'ready to start';
// A pairing old enough that its Runner, never seen, is no longer connecting.
const LONG_AGO_MS = RUNNER_CONNECTING_MS * 2;

beforeAll(async () => {
  db = await migratedDatabase();
  ({ id: actorId } = await db.prisma.actor.create({
    data: { type: 'triage', name: 'Triage', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.prisma.run.deleteMany();
  await db.prisma.runnerPairing.deleteMany();
  await db.prisma.runner.deleteMany();
});

// Waits for what the loop does on its own, reading the database between turns.
const eventually = async (check: () => Promise<boolean>, ms = 3_000): Promise<void> => {
  const deadline = Date.now() + ms;
  while (!(await check()) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

// The planner of this test: the Runner's wait only, as SessionReadinessService reads it first.
const plannerOver = (runners: RunnersService): RunPlannerService => {
  const blocked = new BlockedUtils();
  const blockerOf = async (run: PlannableRun): Promise<Blocked | null> =>
    blocked.runner(await runners.waitOf(run.owner));
  const prepare = async (run: PlannableRun): Promise<RunPreparation> =>
    (await blockerOf(run)) ?? blocked.of(READY);
  return { prepare, blockerOf } as unknown as RunPlannerService;
};

interface ApiProcess {
  runners: RunnersService;
  remote: RemoteRunner;
  // What onApplicationBootstrap runs: the reconciliation subscribes, opens the queue and kicks it.
  start: () => void;
}

// The dispatcher of this test: it starts nothing, and holds no run.
const IDLE_DISPATCHER = { heldIds: (): string[] => [] } as unknown as RunDispatchService;

// The API as Nest wires it for this flow: the people's Runners, the Runner link, the queue and its
// reconciliation, not started yet.
const apiProcess = (): ApiProcess => {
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
  const { runners, streams, owners } = runnersOver(db);
  const { remote } = remoteRunnerOver({
    owners,
    harnesses: { recordReports: () => Promise.resolve() } as unknown as HarnessesService,
    runners,
    streams,
  });
  const { reconciliation } = runQueueOver({
    queue: runs.queue,
    lifecycle: runs.lifecycle,
    planner: plannerOver(runners),
    dispatcher: IDLE_DISPATCHER,
    runner: remote,
  });
  return { runners, remote, start: () => reconciliation.onApplicationBootstrap() };
};

// A machine of the seed member's asking, approved replacing the one before, claiming its token.
const pairedMachine = async (runners: RunnersService, name: string): Promise<string> => {
  const { code, secret } = await runners.requestPairing({ name });
  await runners.pair(developerUser, { code, replace: true });
  const answer = await runners.claimPairing({ secret });
  expect(answer.status).toBe('paired');
  return answer.status === 'paired' ? answer.token : '';
};

// The seed member's first machine, paired long enough ago that it is offline unless it connects.
const pairedLongAgo = async (runners: RunnersService): Promise<string> => {
  const token = await pairedMachine(runners, FIRST);
  await db.prisma.runner.updateMany({
    where: { name: FIRST },
    data: { pairedAt: new Date(Date.now() - LONG_AGO_MS) },
  });
  return token;
};

// The first machine's Runner connected: its stream open, its hello handled (presence, D175).
const connected = async (api: ApiProcess, token: string): Promise<void> => {
  const runner = await api.runners.authenticate(token);
  api.remote.open(runner).subscribe(() => undefined);
  await api.remote.hello(runner, {
    protocolVersion: RUNNER_PROTOCOL_VERSION,
    capabilities: [],
    version: '0.1.0',
    harnesses: [],
    runs: [],
  });
};

const queuedRun = async (): Promise<string> => {
  const { id } = await db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      actorId,
      slot: 1,
      trigger: 'manual',
    },
    select: { id: true },
  });
  return id;
};

const waitOf = (id: string) =>
  db.prisma.run.findUniqueOrThrow({
    where: { id },
    select: { blockedReason: true, blockedCode: true },
  });

const CONNECTING_ON_SECOND = {
  blockedReason: `developer@localhost's machine (${SECOND}) is connecting`,
  blockedCode: 'runner_connecting',
};

describe('A replace of the Runner, and why a queued session waits (D150)', () => {
  test("Given a queued session waiting for the member's first machine, offline, when they pair a second machine replacing it, then the session's stored wait names the second machine at once, connecting", async () => {
    // given
    const api = apiProcess();
    await pairedLongAgo(api.runners);
    const run = await queuedRun();
    api.start();
    await eventually(async () => (await waitOf(run)).blockedReason !== null);
    expect(await waitOf(run)).toEqual({
      blockedReason: `developer@localhost's machine (${FIRST}) is offline: open Tillerly Desktop on it`,
      blockedCode: 'runner_offline',
    });

    // when
    await pairedMachine(api.runners, SECOND);
    await eventually(async () => (await waitOf(run)).blockedReason?.includes(SECOND) ?? false);

    // then
    expect(await waitOf(run)).toEqual(CONNECTING_ON_SECOND);
  });

  test("Given a queued session while the member's first machine is connected, when they pair a second machine replacing it, then the session's stored wait names the second machine at once, connecting, not the one revoked", async () => {
    // given
    const api = apiProcess();
    const token = await pairedLongAgo(api.runners);
    const run = await queuedRun();
    api.start();
    await connected(api, token);
    await eventually(async () => (await waitOf(run)).blockedReason === READY);
    expect(await waitOf(run)).toMatchObject({ blockedReason: READY });

    // when
    await pairedMachine(api.runners, SECOND);
    await eventually(async () => (await waitOf(run)).blockedReason?.includes(SECOND) ?? false);

    // then
    expect(await waitOf(run)).toEqual(CONNECTING_ON_SECOND);
  });
});
