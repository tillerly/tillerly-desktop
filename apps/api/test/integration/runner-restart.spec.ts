import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { MoneyUtils } from '../../src/common/utils/money.utils';
import type { ConnectorHealthService } from '../../src/connectors/connector-health.service';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { DEFAULT_PROMPT } from '../runs/run-prompt-fixtures';
import { runQueueOver } from '../runs/run-queue-fixtures';
import { remoteRunnerOver } from '../runs/remote-runner-fixtures';
import { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import type { RunEventsService } from '../../src/runs/dispatch/run-events.service';
import { RunLogsService } from '../../src/runs/dispatch/run-logs.service';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { RUNNER_DISCONNECTED, RUNNER_GRACE_MS } from '../../src/runs/runs.constants';
import type { RunFinishedEvent } from '../../src/runs/runs.interface';
import { RunLogLinesUtils } from '../../src/runs/utils/run-log-lines.utils';
import { RunOutcomeUtils } from '../../src/runs/utils/run-outcome.utils';
import { SlotNameUtils } from '../../src/runs/utils/slot-name.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { PairedRunnerRef, RunnerStreamEvent } from '../../src/runners/runners.interface';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import {
  addMember,
  developer,
  migratedDatabase,
  pairedRunner,
  runnersOver,
  type TestDatabase,
} from './database';
import {
  RUNNER_PROTOCOL_VERSION,
  RUNNER_RECONNECT_TOLERANCE_MS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { testRunTokens } from '../common/test-config';

// The runs a Runner holds when the API restarts or its stream closes, over a migrated PostgreSQL
// database: the ones its hello reports followed again, their lines stored once, the others ended
// interrupted — at once, or when the tolerance period ends — and each member's runs left to their
// own Runner (D55).

// What a Runner of this version says of its wire in its hello (D117).
const WIRE = {
  protocolVersion: RUNNER_PROTOCOL_VERSION,
  capabilities: [],
  version: '0.1.0',
};

let db: TestDatabase;
let runs: RunRepositories;
let actorId: string;
// The member's Runner, and a colleague's.
let runner: PairedRunnerRef;
let bea: OwnerRef;
let beasRunner: PairedRunnerRef;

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
  runner = await pairedRunner(db.prisma, developer);
  bea = { tenantId: developer.tenantId, memberId: await addMember(db.prisma, 'restart-bea') };
  beasRunner = await pairedRunner(db.prisma, bea);
}, 60_000);

afterAll(() => db.close());
afterEach(() => vi.useRealTimers());

// Run tokens as RunTokensService issues them: 32 random bytes in base64url.
const TOKEN_A = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';
const TOKEN_B = 'Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9Ok3Jq7xY2pLm9Qa1';

// A run the previous process of the API started: running, with the line its dispatch wrote first,
// and the hash of the token it gave its Runner (D94).
const leftRunning = async (owner: OwnerRef = developer, token = TOKEN_A): Promise<string> => {
  const { id } = await db.prisma.run.create({
    data: { ...owner, actorId, slot: 1, trigger: 'manual' },
    select: { id: true },
  });
  await runs.lifecycle.start(id, {
    owner,
    startedAt: new Date(),
    harnessKey: 'claude',
    harnessVersion: null,
    prompt: DEFAULT_PROMPT,
    model: 'sonnet',
    runTokenHash: testRunTokens().hashOf(token),
  });
  await runs.logs.appendMany(id, [
    { seq: 1, kind: 'system', message: 'Triage starting on its task with sonnet' },
  ]);
  return id;
};

const runOf = (id: string) =>
  db.prisma.run.findUniqueOrThrow({
    where: { id },
    select: { status: true, error: true, numTurns: true, blockedReason: true },
  });

const linesOf = async (id: string) =>
  (
    await db.prisma.runLog.findMany({
      where: { runId: id },
      orderBy: { seq: 'asc' },
      select: { seq: true, message: true },
    })
  ).map(({ seq, message }) => `${seq} ${message}`);

// Waits for what the queue does on its own, without a clock of its own: a turn of the event loop at
// a time (setImmediate and Date are left real when the timers are faked).
const eventually = async (check: () => Promise<boolean>, ms = 2_000): Promise<void> => {
  const deadline = Date.now() + ms;
  while (!(await check()) && Date.now() < deadline) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

// A new process of the API, as Nest builds it: the queue, the dispatch and the Runner link over the
// migrated PostgreSQL database. Its start is what onApplicationBootstrap runs.
const apiProcess = () => {
  const announced: RunFinishedEvent[] = [];
  const { runners, streams, owners } = runnersOver(db);
  const { remote, controller, followers } = remoteRunnerOver({
    owners,
    harnesses: { recordReports: () => Promise.resolve() } as unknown as HarnessesService,
    runners,
    streams,
  });
  // A run token resolves for the Runner that holds its run (D94, D175).
  const tokens = testRunTokens(followers);
  const errors = new ErrorUtils();
  const dispatch = new RunDispatchService(
    runs.lifecycle,
    runs.planWork,
    remote,
    new RunLogsService(runs.logs, errors),
    tokens,
    { recordHarnessServers: () => Promise.resolve() } as unknown as ConnectorHealthService,
    {
      emitFinished: (event: RunFinishedEvent) => {
        announced.push(event);
        return Promise.resolve();
      },
    } as unknown as RunEventsService,
    new RunOutcomeUtils(new MoneyUtils()),
    new RunLogLinesUtils(new RunOutcomeUtils(new MoneyUtils())),
    new SlotNameUtils(),
    new OptionalUtils(),
    errors,
  );
  const { queue, reconciliation } = runQueueOver({
    queue: runs.queue,
    lifecycle: runs.lifecycle,
    dispatcher: dispatch,
    runner: remote,
    errors,
  });
  // The member's Runner's stream, as Nest subscribes it.
  const stream: RunnerStreamEvent[] = [];
  const connectRunner = (as: PairedRunnerRef = runner) =>
    remote.open(as).subscribe((event) => stream.push(event));
  return { queue, reconciliation, remote, controller, tokens, announced, stream, connectRunner };
};

describe('A restart of the API while the Runner holds a session', () => {
  test('Given runs left running, when the Runner says hello reporting one of them, then that one goes on with its run token valid again, the others end interrupted', async () => {
    // given
    const [kept, lost] = [await leftRunning(), await leftRunning()];
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();

    // when
    api.connectRunner();
    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: kept, runToken: TOKEN_A }],
    });
    await eventually(async () => (await runOf(lost)).status === 'failed');

    // then
    expect(await runOf(kept)).toMatchObject({ status: 'running' });
    expect(await runOf(lost)).toMatchObject({ status: 'failed', error: RUN_ENDINGS.interrupted });
    expect(api.tokens.resolve(TOKEN_A, runner)).toMatchObject({
      runId: kept,
      actorType: 'triage',
    });
  });

  test('Given a run left running, when the Runner says hello reporting it with another token than the one its row keeps the hash of, then it is not followed: the Runner is told to stop it, the token is not registered, and the run ends interrupted (D94)', async () => {
    const kept = await leftRunning(developer, TOKEN_A);
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();
    api.connectRunner();

    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: kept, runToken: TOKEN_B }],
    });
    await eventually(async () => (await runOf(kept)).status === 'failed');

    expect(api.stream.filter((event) => event.type)).toEqual([
      { type: 'cancel', data: { runId: kept } },
    ]);
    expect(api.tokens.resolve(TOKEN_B, runner)).toBeNull();
    expect(await runOf(kept)).toMatchObject({ status: 'failed', error: RUN_ENDINGS.interrupted });
  });

  test('Given a run followed again after a restart, when the Runner sends its lines twice and then its result, then each line is stored once, the result line after them, and RunFinished is announced', async () => {
    // given
    const kept = await leftRunning();
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();
    api.connectRunner();
    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: kept, runToken: TOKEN_A }],
    });

    // when: the lines buffered while the API was down, sent again because an answer was lost
    const lines = {
      lines: [
        { seq: 2, kind: 'text' as const, message: 'Reading the logs' },
        { seq: 3, kind: 'text' as const, message: 'Found the error' },
      ],
    };
    api.controller.logs(runner, kept, lines);
    api.controller.logs(runner, kept, lines);
    api.controller.result(runner, kept, {
      ended: 'finished',
      result: {
        type: 'result',
        isError: false,
        durationMs: 2_000,
        numTurns: 4,
        costUsd: 0.5,
        summary: 'done',
        permissionDenials: [],
      },
      failure: null,
      failureKind: null,
      sessionId: 'session-1',
      sandbox: null,
      refusedFolders: [],
    });
    await eventually(async () => (await runOf(kept)).status === 'succeeded');

    // then
    expect(await runOf(kept)).toMatchObject({ status: 'succeeded', numTurns: 4 });
    expect(await linesOf(kept)).toEqual([
      '1 Triage starting on its task with sonnet',
      '2 Reading the logs',
      '3 Found the error',
      '4 ■ Finished in 0m 2s · 4 turns · $0.50',
    ]);
    expect(api.announced).toEqual([
      expect.objectContaining({ runId: kept, status: 'succeeded', sessionId: 'session-1' }),
    ]);
    expect(api.tokens.resolve(TOKEN_A, runner)).toBeNull();
  });

  test('Given lines stored, when lines of the same numbers are appended again, then the append does not fail and each number keeps its first line — the conflict on run_logs_run_id_seq_key passed over, never a line rewritten', async () => {
    // given
    const id = await leftRunning();
    await runs.logs.appendMany(id, [{ seq: 2, kind: 'text', message: 'Reading the logs' }]);

    // when
    await runs.logs.appendMany(id, [
      { seq: 2, kind: 'text', message: 'Reading the logs, again' },
      { seq: 3, kind: 'text', message: 'Found the error' },
    ]);

    // then
    expect(await linesOf(id)).toEqual([
      '1 Triage starting on its task with sonnet',
      '2 Reading the logs',
      '3 Found the error',
    ]);
  });

  test('Given a run the Runner reports that is no longer running, when it says hello, then the Runner is told to stop it and its token is not registered', async () => {
    const gone = await leftRunning();
    await runs.lifecycle.cancel(developer, gone, RUN_ENDINGS.cancelled, new Date());
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();
    api.connectRunner();

    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: gone, runToken: TOKEN_B }],
    });

    expect(api.stream.filter((event) => event.type)).toEqual([
      { type: 'cancel', data: { runId: gone } },
    ]);
    expect(api.tokens.resolve(TOKEN_B, runner)).toBeNull();
  });
});

// The fake clock of the tolerance period; the database answers in real time.
const fakeTimers = () =>
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });

// An API process following a run the Runner holds, whose stream has just closed.
const disconnected = async () => {
  const kept = await leftRunning();
  const api = apiProcess();
  api.reconciliation.onApplicationBootstrap();
  const stream = api.connectRunner();
  await api.remote.hello(runner, {
    ...WIRE,
    harnesses: [],
    runs: [{ runId: kept, runToken: TOKEN_A }],
  });
  await eventually(async () => api.tokens.resolve(TOKEN_A, runner) !== null);
  stream.unsubscribe();
  await eventually(async () => (await runOf(kept)).blockedReason !== null);
  return { kept, api };
};

describe('A Runner whose stream closes while the API lives', () => {
  test('Given a run whose Runner stream closed, when the tolerance period has not ended, then the run is still running, says why it is unattended, and its run token still works', async () => {
    const { kept, api } = await disconnected();

    expect(await runOf(kept)).toMatchObject({
      status: 'running',
      blockedReason: RUNNER_DISCONNECTED,
    });
    expect(api.tokens.resolve(TOKEN_A, runner)).toMatchObject({ runId: kept });
    // Once when it was last seen is written, which nobody waits for.
    await eventually(async () => (await api.remote.waitOf(developer))?.state === 'offline');
    await expect(api.remote.waitOf(developer)).resolves.toMatchObject({ state: 'offline' });
  });

  test('Given a Runner back within the tolerance period reporting the run, when its late lines and its result arrive, then the run is attended again, each line stored once, the result recorded and RunFinished announced once', async () => {
    // given
    const { kept, api } = await disconnected();

    // when
    api.connectRunner();
    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: kept, runToken: TOKEN_A }],
    });
    await eventually(async () => (await runOf(kept)).blockedReason === null);
    const lines = { lines: [{ seq: 2, kind: 'text' as const, message: 'While away' }] };
    api.controller.logs(runner, kept, lines);
    api.controller.logs(runner, kept, lines);
    api.controller.result(runner, kept, {
      ended: 'finished',
      result: {
        type: 'result',
        isError: false,
        durationMs: 1_000,
        numTurns: 2,
        costUsd: 0.1,
        summary: 'done',
        permissionDenials: [],
      },
      failure: null,
      failureKind: null,
      sessionId: 'session-1',
      sandbox: null,
      refusedFolders: [],
    });
    await eventually(async () => (await runOf(kept)).status === 'succeeded');

    // then
    expect(await runOf(kept)).toMatchObject({ status: 'succeeded', blockedReason: null });
    expect(await linesOf(kept)).toEqual([
      '1 Triage starting on its task with sonnet',
      '2 While away',
      '3 ■ Finished in 0m 1s · 2 turns · $0.10',
    ]);
    expect(api.announced.map((event) => [event.runId, event.status])).toEqual([
      [kept, 'succeeded'],
    ]);
    expect(api.tokens.resolve(TOKEN_A, runner)).toBeNull();
  });

  test('Given a Runner back within the tolerance period that no longer holds the run, when it says hello, then the run ends interrupted by the Runner, once', async () => {
    const { kept, api } = await disconnected();

    api.connectRunner();
    await api.remote.hello(runner, { ...WIRE, harnesses: [], runs: [] });
    await eventually(async () => (await runOf(kept)).status === 'failed');

    expect(await runOf(kept)).toMatchObject({
      status: 'failed',
      error: RUN_ENDINGS.runnerStopped,
      blockedReason: null,
    });
    expect(api.announced.map((event) => [event.runId, event.status])).toEqual([[kept, 'failed']]);
  });

  test('Given a Runner that does not come back, when the tolerance period ends, then the run ends interrupted by the Runner, once, not before', async () => {
    fakeTimers();
    const { kept, api } = await disconnected();

    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS - 1_000);
    await eventually(async () => false, 50);
    const before = (await runOf(kept)).status;
    await vi.advanceTimersByTimeAsync(1_000);
    await eventually(async () => api.announced.length > 0);

    expect(before).toBe('running');
    expect(await runOf(kept)).toMatchObject({
      status: 'failed',
      error: RUN_ENDINGS.runnerStopped,
      blockedReason: null,
    });
    expect(api.announced.map((event) => [event.runId, event.status])).toEqual([[kept, 'failed']]);
  });

  test('Given a run whose Runner is away, when the dashboard cancels it, then it is cancelled at once, announced once, and the Runner is told to stop it when it is back', async () => {
    const { kept, api } = await disconnected();

    await api.queue.cancel(developer, kept);
    await eventually(async () => (await runOf(kept)).status === 'cancelled');
    api.connectRunner();
    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: kept, runToken: TOKEN_A }],
    });

    expect(await runOf(kept)).toMatchObject({ status: 'cancelled', error: RUN_ENDINGS.cancelled });
    expect(api.announced.map((event) => [event.runId, event.status])).toEqual([
      [kept, 'cancelled'],
    ]);
    expect(api.stream.filter((event) => event.type)).toEqual([
      { type: 'cancel', data: { runId: kept } },
    ]);
    expect(api.tokens.resolve(TOKEN_A, runner)).toBeNull();
  });

  test('Given a run the Runner reported at the start of the API, when its stream closes before the grace period ends, then the start reconciliation leaves it, and it ends once, when the tolerance period ends', async () => {
    const kept = await leftRunning();
    fakeTimers();
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();
    const stream = api.connectRunner();
    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: kept, runToken: TOKEN_A }],
    });
    stream.unsubscribe();

    await vi.advanceTimersByTimeAsync(RUNNER_GRACE_MS);
    await eventually(async () => false, 50);
    const afterGrace = await runOf(kept);
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS - RUNNER_GRACE_MS);
    await eventually(async () => api.announced.length > 0);

    expect(afterGrace).toMatchObject({ status: 'running' });
    expect(await runOf(kept)).toMatchObject({ status: 'failed', error: RUN_ENDINGS.runnerStopped });
    expect(api.announced.map((event) => [event.runId, event.status])).toEqual([[kept, 'failed']]);
  });
});

describe('Why a running run is unattended', () => {
  test('Given a run no longer running, when its Runner is said to be away, then nothing is written', async () => {
    const ended = await leftRunning();
    await runs.lifecycle.cancel(developer, ended, RUN_ENDINGS.cancelled, new Date());

    await runs.lifecycle.setUnattended(ended, RUNNER_DISCONNECTED);

    expect(await runOf(ended)).toMatchObject({ status: 'cancelled', blockedReason: null });
  });
});

// When the member's Runner was last seen, as its row keeps it.
const lastSeen = (at: Date | null) =>
  db.prisma.runner.update({ where: { id: runner.runnerId }, data: { lastSeenAt: at } });

describe('A start of the API whose Runner does not come back', () => {
  test('Given runs left running and a Runner last seen long ago that does not connect, when the grace period ends, then every one of them is marked interrupted, not before', async () => {
    const left = await leftRunning();
    await lastSeen(new Date(Date.now() - 10 * RUNNER_RECONNECT_TOLERANCE_MS));
    fakeTimers();
    const api = apiProcess();

    api.reconciliation.onApplicationBootstrap();
    await eventually(async () => false, 50);
    await vi.advanceTimersByTimeAsync(RUNNER_GRACE_MS - 1_000);
    const before = (await runOf(left)).status;
    await vi.advanceTimersByTimeAsync(1_000);
    vi.useRealTimers();
    await eventually(async () => (await runOf(left)).status === 'failed');

    expect(before).toBe('running');
    expect(await runOf(left)).toMatchObject({ status: 'failed', error: RUN_ENDINGS.interrupted });
  });

  test('Given a Runner seen a minute before the API restarted, when it does not connect, then its runs wait what is left of the tolerance, not only the grace: the restart does not cut it short', async () => {
    const left = await leftRunning();
    await lastSeen(new Date(Date.now() - 60_000));
    fakeTimers();
    const api = apiProcess();

    api.reconciliation.onApplicationBootstrap();
    await eventually(async () => false, 50);
    await vi.advanceTimersByTimeAsync(RUNNER_GRACE_MS * 2);
    await eventually(async () => false, 50);
    const afterTheGrace = (await runOf(left)).status;
    // To the end of what was left of the tolerance, and no further: the interruption's transaction then
    // starts in real time, which Prisma bounds (maxWait) by a timer the fake clock would run out.
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS - 60_000 - RUNNER_GRACE_MS * 2);
    vi.useRealTimers();
    await eventually(async () => (await runOf(left)).status === 'failed');

    expect(afterTheGrace).toBe('running');
    expect(await runOf(left)).toMatchObject({ status: 'failed', error: RUN_ENDINGS.interrupted });
  });
});

describe("A restart with two members' Runners (D55)", () => {
  test("Given runs left running by two members, when one member's Runner says hello reporting none, then only that member's runs are interrupted; the colleague's wait for their own Runner, which keeps its own", async () => {
    await lastSeen(new Date());
    const [mine, beas] = [await leftRunning(), await leftRunning(bea, TOKEN_B)];
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();

    api.connectRunner();
    await api.remote.hello(runner, { ...WIRE, harnesses: [], runs: [] });
    await eventually(async () => (await runOf(mine)).status === 'failed');
    const beasWhileAway = (await runOf(beas)).status;
    api.connectRunner(beasRunner);
    await api.remote.hello(beasRunner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: beas, runToken: TOKEN_B }],
    });
    await eventually(async () => api.tokens.resolve(TOKEN_B, beasRunner) !== null);

    expect(await runOf(mine)).toMatchObject({ status: 'failed', error: RUN_ENDINGS.interrupted });
    expect(beasWhileAway).toBe('running');
    expect(await runOf(beas)).toMatchObject({ status: 'running' });
    expect(api.tokens.resolve(TOKEN_B, beasRunner)).toMatchObject({ runId: beas, owner: bea });
  });

  test("Given a member's Runner that reports a colleague's run, when it says hello, then the run is not followed for it: it is told to stop it, and the colleague's run is left to their own Runner", async () => {
    const beas = await leftRunning(bea);
    const api = apiProcess();
    api.reconciliation.onApplicationBootstrap();

    api.connectRunner();
    await api.remote.hello(runner, {
      ...WIRE,
      harnesses: [],
      runs: [{ runId: beas, runToken: TOKEN_A }],
    });

    expect(api.stream.filter((event) => event.type)).toEqual([
      { type: 'cancel', data: { runId: beas } },
    ]);
    expect(api.tokens.resolve(TOKEN_A, runner)).toBeNull();
    expect(api.tokens.resolve(TOKEN_A, beasRunner)).toBeNull();
    expect(await runOf(beas)).toMatchObject({ status: 'running' });
    await runs.lifecycle.cancel(bea, beas, RUN_ENDINGS.cancelled, new Date());
  });
});
