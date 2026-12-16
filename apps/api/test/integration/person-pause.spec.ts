import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import { PauseService } from '../../src/runs/pause/pause.service';
import type { SessionsChoice } from '../../src/runs/pause/pause.types';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';
import type { RunPlannerService } from '../../src/runs/planning/run-planner.service';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { OwnerRef, SignedInUser } from '../../src/tenancy/tenancy.interface';
import { remoteRunnerOver } from '../runs/remote-runner-fixtures';
import { DEFAULT_PROMPT } from '../runs/run-prompt-fixtures';
import { runQueueOver } from '../runs/run-queue-fixtures';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { addMember, developer, migratedDatabase, runnersOver, type TestDatabase } from './database';

// Pause, Resume and Stop now (D204) over a migrated PostgreSQL database: the start of a paused
// person's session is refused by its own write, whatever was read before it, and a colleague's is not;
// why each queued one waits is written at once, and cleared by Resume; Stop now ends the person's
// running sessions and no one else's, the queued ones kept. The Runner is paired to nobody here: what
// is proven is the API's side.

const USER: SignedInUser = { userId: DEVELOPMENT_SEED.userId };
// What the planner of this test answers once nothing holds the session: it stays queued, so that its
// reason is read.
const READY = 'ready to start';
const STARTS_AT_ONCE = 20;

// What the planner of this test reads of a session: whose it is.
interface OwnedWork {
  owner: OwnerRef;
}

let db: TestDatabase;
let runs: RunRepositories;
let actorId: string;
let bea: OwnerRef;

beforeAll(async () => {
  db = await migratedDatabase();
  runs = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
  });
  ({ id: actorId } = await db.prisma.actor.create({
    data: { type: 'triage', name: 'Triage', description: '' },
    select: { id: true },
  }));
  bea = { tenantId: developer.tenantId, memberId: await addMember(db.prisma, 'bea') };
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.prisma.run.deleteMany();
  await db.prisma.userSettings.updateMany({ data: { pausedAt: null } });
});

const queued = async (owner: OwnerRef): Promise<string> =>
  (
    await db.prisma.run.create({
      data: {
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        actorId,
        slot: 1,
        trigger: 'manual',
      },
      select: { id: true },
    })
  ).id;

const start = (owner: OwnerRef, id: string) =>
  runs.lifecycle.start(id, {
    owner,
    startedAt: new Date(),
    harnessKey: 'claude',
    harnessVersion: null,
    prompt: DEFAULT_PROMPT,
    model: 'sonnet',
    runTokenHash: `hash-of-${id}`,
  });

const rowOf = (id: string) =>
  db.prisma.run.findUniqueOrThrow({
    where: { id },
    select: { status: true, blockedReason: true, blockedCode: true },
  });

// Waits for what the dispatcher does on its own, reading the database between turns.
const eventually = async (check: () => Promise<boolean>, ms = 3_000): Promise<void> => {
  const deadline = Date.now() + ms;
  while (!(await check()) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

// The API as Nest wires it for this flow, its dispatcher holding no run: the choice made, then the
// queue's passes.
const choosing = (): {
  choose: (sessions: SessionsChoice) => Promise<boolean>;
  open: () => void;
} => {
  const { runners, streams, owners } = runnersOver(db);
  const { remote } = remoteRunnerOver({
    owners,
    harnesses: {} as HarnessesService,
    runners,
    streams,
  });
  const blocked = new BlockedUtils();
  const planner = {
    prepare: async (run: OwnedWork) =>
      blocked.runner(await runners.waitOf(run.owner)) ?? blocked.of(READY),
  } as unknown as RunPlannerService;
  const dispatcher = {
    heldIds: (): string[] => [],
    stopOf: (): string[] => [],
    stop: () => false,
  } as unknown as RunDispatchService;
  const { queue, reconciliation } = runQueueOver({
    queue: runs.queue,
    lifecycle: runs.lifecycle,
    planner,
    dispatcher,
    runner: remote,
  });
  const pauses = new PauseService(runners, owners, queue);
  return {
    choose: async (sessions) => (await pauses.choose(USER, { sessions })).paused,
    open: () => reconciliation.onApplicationBootstrap(),
  };
};

describe('No session of a paused person starts', () => {
  test('Given a queued session prepared before the pause, when its start is written after it, then it is refused and the session stays queued; resumed, the same start is written', async () => {
    const { choose } = choosing();
    const id = await queued(developer);

    expect(await choose('finish')).toBe(true);
    expect(await start(developer, id)).toBe('not_queued');
    expect((await rowOf(id)).status).toBe('queued');

    expect(await choose('start')).toBe(false);
    expect(await start(developer, id)).toBe('started');
  });

  test('Given a person paused, when the session of a colleague who never set anything starts, then it starts', async () => {
    await choosing().choose('finish');
    const id = await queued(bea);

    expect(await start(bea, id)).toBe('started');
  });

  test('Given many sessions starting while the person pauses, when all is done, then each one started or stayed queued as its start was told, and no start is written any more', async () => {
    const { choose } = choosing();
    const ids = await Promise.all(Array.from({ length: STARTS_AT_ONCE }, () => queued(developer)));

    const pausing = choose('finish');
    const told = await Promise.allSettled(ids.map((id) => start(developer, id)));
    expect(await pausing).toBe(true);

    const statuses = await Promise.all(ids.map(async (id) => (await rowOf(id)).status));
    expect(told.map((one) => one.status === 'fulfilled' && one.value === 'started')).toEqual(
      statuses.map((status) => status === 'running'),
    );
    const left = ids.filter((_, index) => statuses[index] === 'queued');
    const again = await Promise.all(
      left.concat(await queued(developer)).map((id) => start(developer, id)),
    );
    expect(new Set(again)).toEqual(new Set(['not_queued']));
  });
});

describe('Why a queued session waits, once the person paused', () => {
  test('Given a session waiting for the machine, when the person pauses, then its reason says so at once with its code; resumed, it says the machine again', async () => {
    const { choose, open } = choosing();
    const id = await queued(developer);
    open();
    await eventually(async () => (await rowOf(id)).blockedCode === 'runner_not_paired');

    await choose('finish');
    await eventually(async () => (await rowOf(id)).blockedCode === 'paused');
    expect(await rowOf(id)).toEqual({
      status: 'queued',
      blockedReason:
        "developer@localhost's machine is paused: the session starts once it is resumed",
      blockedCode: 'paused',
    });

    await choose('start');
    await eventually(async () => (await rowOf(id)).blockedCode === 'runner_not_paired');
    expect((await rowOf(id)).blockedCode).toBe('runner_not_paired');
  });
});

describe('Stop now', () => {
  test("Given sessions running and queued of the person's, and one of a colleague's, when the person asks Stop now, then theirs running ends cancelled, the queued one waits, and the colleague's goes on", async () => {
    const running = await queued(developer);
    const waiting = await queued(developer);
    const colleagues = await queued(bea);
    await start(developer, running);
    await start(bea, colleagues);

    expect(await choosing().choose('stop')).toBe(true);

    expect([
      (await rowOf(running)).status,
      (await rowOf(waiting)).status,
      (await rowOf(colleagues)).status,
    ]).toEqual(['cancelled', 'queued', 'running']);
  });

  test('Given a session running, when the person pauses, then it goes on', async () => {
    const running = await queued(developer);
    await start(developer, running);

    await choosing().choose('finish');

    expect((await rowOf(running)).status).toBe('running');
  });
});
