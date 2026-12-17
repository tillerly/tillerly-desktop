import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { ProjectRecord } from '../../src/projects/projects.interface';
import type { ProjectsService } from '../../src/projects/projects.service';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import type { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import { DEFAULT_PROMPT } from '../runs/run-prompt-fixtures';
import { runRepositoriesOver } from '../runs/run-repositories';
import { runQueueOver } from '../runs/run-queue-fixtures';
import {
  addMember,
  createProject,
  migratedDatabase,
  type TestDatabase,
  developer,
  developerOwns,
} from './database';

// Run triage on a migrated PostgreSQL database: queued by hand, the teammate's own (D39), one at a
// time per project — two clicks at once, the schedule after a manual one, a manual one after the
// schedule's —, another once the last finished; a resolver's slot letting one follow-up per ticket
// through (D60); Stop and Cancel by the session's owner only (`RUN_NOT_YOURS`); the alerts' waiting
// reasons a member's own (D70).
let db: TestDatabase;
let triageId: string;
let resolverId: string;
let projectId: string;
let project: Pick<ProjectRecord, 'id' | 'name' | 'enabled' | 'connectors'>;

const LOGS = {
  role: 'logs',
  connectorId: 'connector-datadog',
  connectorKey: 'datadog',
  connectorName: 'Datadog',
  tracker: null,
  builtIn: true,
  url: null,
} as const;

// The run repositories over the real PostgreSQL database.
const repositories = () =>
  runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
  });

// The queue over a real PostgreSQL database, with the project the projects module answers. Nothing is
// dispatched: the queue waits for the start's reconciliation, which no test runs.
const queueOver = () => {
  const { queue, lifecycle } = repositories();
  return runQueueOver({
    queue,
    lifecycle,
    projects: { getRecord: () => Promise.resolve(project) } as unknown as ProjectsService,
  }).queue;
};

const triagesOf = () =>
  db.prisma.run.findMany({
    where: { actorId: triageId, projectId },
    select: { trigger: true, status: true },
  });

beforeAll(async () => {
  db = await migratedDatabase();
  projectId = (await createProject(db.prisma, 'run-triage')).id;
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
  await db.prisma.run.deleteMany();
  project = {
    id: projectId,
    name: 'run-triage',
    enabled: true,
    connectors: { tickets: null, documentation: null, logs: LOGS },
  };
});

afterAll(() => db.close());

describe('Run triage, one at a time per project, on a migrated PostgreSQL database', () => {
  test('Given an enabled project with logs and no triage, when Run triage is clicked, then a triage is queued by hand', async () => {
    const run = await queueOver().enqueueTriage(projectId, developer);

    expect(run).toMatchObject({ actorId: triageId, slot: 1, projectId, trigger: 'manual' });
    expect(await triagesOf()).toEqual([{ trigger: 'manual', status: 'queued' }]);
  });

  test("Given a teammate clicks Run triage, when it is queued, then the triage is theirs and its RunQueued event their organization's (D39)", async () => {
    const teammate = { ...developer, memberId: await addMember(db.prisma, 'grace') };

    const run = await queueOver().enqueueTriage(projectId, teammate);

    expect(
      await db.prisma.run.findUnique({
        where: { id: run.id },
        select: { tenantId: true, memberId: true },
      }),
    ).toEqual(teammate);
    expect(
      await db.prisma.domainEvent.findFirst({
        where: { name: 'RunQueued' },
        orderBy: { id: 'desc' },
        select: { tenantId: true },
      }),
    ).toEqual({ tenantId: teammate.tenantId });
  });

  test('Given a triage queued, when Run triage is clicked again, then it is refused, saying who started the first one and when', async () => {
    const queue = queueOver();
    await queue.enqueueTriage(projectId, developer);

    await expect(queue.enqueueTriage(projectId, developer)).rejects.toMatchObject({
      code: 'TRIAGE_ALREADY_ACTIVE',
      message: expect.stringMatching(
        /run-triage .*started by hand at \d{4}-\d\d-\d\d \d\d:\d\d UTC/,
      ),
    });
    expect(await triagesOf()).toHaveLength(1);
  });

  test('Given two clicks at the same instant, when both reach the database, then one triage is queued and the other refused', async () => {
    const queue = queueOver();

    const outcomes = await Promise.allSettled([
      queue.enqueueTriage(projectId, developer),
      queue.enqueueTriage(projectId, developer),
    ]);

    expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await triagesOf()).toHaveLength(1);
  });

  test('Given a triage started by hand, when the schedule comes due, then it queues none', async () => {
    const queue = queueOver();
    await queue.enqueueTriage(projectId, developer);

    expect(
      await queue.enqueue({
        owner: developer,
        projectId,
        actorType: 'triage',
        trigger: 'schedule',
      }),
    ).toEqual([]);
    expect(await triagesOf()).toEqual([{ trigger: 'manual', status: 'queued' }]);
  });

  test('Given a triage the schedule queued, when Run triage is clicked, then it is refused, saying the schedule started it', async () => {
    const queue = queueOver();
    await queue.enqueue({ owner: developer, projectId, actorType: 'triage', trigger: 'schedule' });

    await expect(queue.enqueueTriage(projectId, developer)).rejects.toMatchObject({
      message: expect.stringContaining('started by its schedule'),
    });
  });

  test('Given the last triage finished, when Run triage is clicked, then another is queued', async () => {
    const queue = queueOver();
    const { id } = await queue.enqueueTriage(projectId, developer);
    await db.prisma.run.update({ where: { id }, data: { status: 'succeeded' } });

    await queue.enqueueTriage(projectId, developer);

    expect(await triagesOf()).toHaveLength(2);
  });

  test.each([
    ['turned off', { enabled: false }, 'TRIAGE_PROJECT_OFF'],
    [
      'with no Logs connector',
      { connectors: { tickets: null, documentation: null, logs: null } },
      'TRIAGE_WITHOUT_LOGS',
    ],
  ])(
    'Given a project %s, when Run triage is clicked, then it is refused',
    async (_, change, code) => {
      project = { ...project, ...change };

      await expect(queueOver().enqueueTriage(projectId, developer)).rejects.toMatchObject({ code });
      expect(await triagesOf()).toEqual([]);
    },
  );

  test("Given a resolver's slot on the project, when follow-ups of its tickets queue on it, then the database lets one per ticket through: only a slot's own session is one at a time, and a ticket's follow-up one queued (D60)", async () => {
    const run = (data: { planTicketId?: string; followUpTicketId?: string } = {}) =>
      db.prisma.run.create({
        data: { ...developer, actorId: resolverId, slot: 1, projectId, trigger: 'manual', ...data },
      });
    await run();

    await expect(run()).rejects.toThrow();
    const ticketOf = (key: string) =>
      db.prisma.ticket.create({
        data: { ...developerOwns, projectId, key, summary: 'x', slot: 1, status: 'in_progress' },
        select: { id: true },
      });
    const [first, second] = [await ticketOf('PAY-1'), await ticketOf('PAY-2')];
    await expect(
      Promise.all([run({ followUpTicketId: first.id }), run({ followUpTicketId: second.id })]),
    ).resolves.toHaveLength(2);
    await expect(run({ followUpTicketId: first.id })).rejects.toThrow();
  });
});

describe("Stop or Cancel on the dashboard: by the session's owner only", () => {
  test("Given a member's queued session, when a colleague cancels it, then it is refused RUN_NOT_YOURS and stays queued; its owner cancels it", async () => {
    const queued = await db.prisma.run.create({
      data: { ...developer, actorId: triageId, slot: 77, projectId, trigger: 'manual' },
      select: { id: true },
    });
    const colleague = { ...developer, memberId: await addMember(db.prisma, 'stop-colleague') };
    const queue = queueOver();
    const statusOf = async () =>
      (
        await db.prisma.run.findUniqueOrThrow({
          where: { id: queued.id },
          select: { status: true },
        })
      ).status;

    await expect(queue.cancelOwn(colleague, queued.id)).rejects.toMatchObject({
      code: 'RUN_NOT_YOURS',
    });
    expect(await statusOf()).toBe('queued');
    await expect(queue.cancelOwn(colleague, 'no-such-run')).rejects.toMatchObject({
      code: 'RUN_NOT_FOUND',
    });

    await queue.cancelOwn(developer, queued.id);
    expect(await statusOf()).toBe('cancelled');
  });

  // The dispatch holds a run from before it starts: what it answers to a stop here is "held" once the
  // start is written, as the real one would.
  test('Given a queued session the dispatch starts between the read of its status and the write of its cancel, when its member stops it, then it ends cancelled and the dispatch is told to stop its job', async () => {
    const { queue: rows, lifecycle } = repositories();
    const queued = await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        actorId: triageId,
        slot: 78,
        projectId,
        trigger: 'manual',
      },
      select: { id: true },
    });
    const held = new Set<string>();
    const stopped: string[] = [];
    const readThenStarted = Object.create(rows) as typeof rows;
    readThenStarted.findStatus = async (tenant, id) => {
      const read = await rows.findStatus(tenant, id);
      held.add(id);
      await lifecycle.start(id, {
        owner: developer,
        startedAt: new Date(),
        harnessKey: 'claude',
        harnessVersion: null,
        prompt: DEFAULT_PROMPT,
        model: 'sonnet',
        runTokenHash: `hash-of-${id}`,
      });
      return read;
    };
    const { queue } = runQueueOver({
      queue: readThenStarted,
      lifecycle,
      dispatcher: {
        stop: (id: string) => {
          stopped.push(id);
          return held.has(id);
        },
      } as unknown as RunDispatchService,
    });

    await queue.cancelOwn(developer, queued.id);

    expect(stopped).toEqual([queued.id]);
    expect(
      await db.prisma.run.findUniqueOrThrow({
        where: { id: queued.id },
        select: { status: true },
      }),
    ).toEqual({ status: 'cancelled' });
  });

  test("Given a member's session and a colleague's, both waiting on what blocks them, when the member's alerts read the reasons, then only their own is there: only they unblock it (D70)", async () => {
    const colleague = { ...developer, memberId: await addMember(db.prisma, 'waiting-colleague') };
    const waiting = (owner: typeof developer, slot: number, blockedReason: string) =>
      db.prisma.run.create({
        data: { ...owner, actorId: triageId, slot, projectId, trigger: 'manual', blockedReason },
      });
    await waiting(developer, 78, 'Your harness is not ready');
    await waiting(colleague, 79, "Your colleague's harness is not ready");
    const runs = repositories().views;

    // Each with its code: none for a run held before the codes were kept on it.
    expect(await runs.waitingReasons(developer)).toEqual([
      { reason: 'Your harness is not ready', code: null },
    ]);
    expect(await runs.waitingReasons(colleague)).toEqual([
      { reason: "Your colleague's harness is not ready", code: null },
    ]);
  });
});
