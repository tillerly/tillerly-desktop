import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { runQueueOver } from '../runs/run-queue-fixtures';
import { RunQueueService } from '../../src/runs/queue/run-queue.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import {
  createProject,
  developer,
  developerOwns,
  migratedDatabase,
  type TestDatabase,
} from './database';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// One follow-up waits per ticket (D60), through the real queue and repository over a migrated
// PostgreSQL database, and what follows a ticket whose pull request is open on its tracker (D82). Nothing is
// dispatched: the queue waits for the start's reconciliation, which no test runs.

let db: TestDatabase;
let runs: RunRepositories;
let queue: RunQueueService;
let projectId: string;
let ticketIds: string[];

beforeAll(async () => {
  db = await migratedDatabase();
  projectId = (await createProject(db.prisma, 'follow-ups')).id;
  await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
  });
  ticketIds = await Promise.all(
    ['PAY-1', 'PAY-2'].map(async (key) => {
      const { id } = await db.prisma.ticket.create({
        data: { ...developerOwns, projectId, key, slot: 1, status: 'pr_open' },
        select: { id: true },
      });
      return id;
    }),
  );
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
  ({ queue } = runQueueOver({ queue: runs.queue, lifecycle: runs.lifecycle }));
}, 60_000);

beforeEach(async () => {
  await db.prisma.run.deleteMany();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => db.close());

const followUpOf = (ticketId: string, trigger: 'schedule' | 'manual' = 'schedule') =>
  queue.enqueueFollowUp({ id: ticketId, owner: developer, projectId, slot: 1 }, trigger);

// The read the repository makes of the queued follow-up, which a test runs something before.
type FindFirst = TestDatabase['prisma']['run']['findFirst'];
type FindFirstArgs = Parameters<FindFirst>[0];

const queuedOf = (ticketId: string) =>
  db.prisma.run.findMany({
    where: { followUpTicketId: ticketId, status: 'queued' },
    select: { id: true },
  });

// A ticket of the member's waiting for their answer (D159), its pull request known or not.
const waitingTicketOf = (key: string, pullRequestId: number | null) => ({
  tenantId: developerOwns.tenantId,
  ownerId: developerOwns.ownerId,
  projectId,
  key,
  slot: 1,
  status: 'needs_human' as const,
  pullRequestId,
});

describe('One follow-up waits per ticket (D60), on a migrated PostgreSQL database', () => {
  test('Given a review, an answer and a Resume asking for a follow-up of one ticket at once, when they are queued, then they are one: one row waits', async () => {
    // when
    const [review, answer, resume] = await Promise.all([
      followUpOf(ticketIds[0] ?? ''),
      followUpOf(ticketIds[0] ?? ''),
      followUpOf(ticketIds[0] ?? '', 'manual'),
    ]);

    // then
    expect(new Set([review.id, answer.id, resume.id]).size).toBe(1);
    expect(await queuedOf(ticketIds[0] ?? '')).toEqual([{ id: review.id }]);
  });

  test("Given two tickets of one resolver on one project, when each gets new comments, then each queues its own: the slot's limit is the dispatch's", async () => {
    // when
    const first = await followUpOf(ticketIds[0] ?? '');
    const second = await followUpOf(ticketIds[1] ?? '');

    // then
    expect(first.id).not.toBe(second.id);
    expect(first.slot).toBe(1);
    expect(second.slot).toBe(1);
  });

  test('Given the follow-up of a ticket started, when the ticket gets new comments, then another waits behind it', async () => {
    // given
    const running = await followUpOf(ticketIds[0] ?? '');
    await db.prisma.run.update({ where: { id: running.id }, data: { status: 'running' } });

    // when
    const next = await followUpOf(ticketIds[0] ?? '');

    // then
    expect(next.id).not.toBe(running.id);
    expect(await queuedOf(ticketIds[0] ?? '')).toEqual([{ id: next.id }]);
  });

  test('Given the queued follow-up starting between the collision and its read, when the ticket asks for another, then it is queued after all', async () => {
    // given
    const started = await followUpOf(ticketIds[0] ?? '');
    const read = db.prisma.run.findFirst.bind(db.prisma.run);
    vi.spyOn(db.prisma.run, 'findFirst').mockImplementationOnce((async (args: FindFirstArgs) => {
      await db.prisma.run.update({ where: { id: started.id }, data: { status: 'running' } });
      return read(args);
    }) as unknown as FindFirst);

    // when
    const next = await followUpOf(ticketIds[0] ?? '');

    // then
    expect(next.id).not.toBe(started.id);
    expect(await queuedOf(ticketIds[0] ?? '')).toEqual([{ id: next.id }]);
  });

  test('Given another follow-up queued as the first one starts, when the ticket asks for one, then the second collision answers that other one, not an error', async () => {
    // given
    const started = await followUpOf(ticketIds[0] ?? '');
    let other = '';
    vi.spyOn(db.prisma.run, 'findFirst').mockImplementationOnce((async () => {
      await db.prisma.run.update({ where: { id: started.id }, data: { status: 'running' } });
      other = (await followUpOf(ticketIds[0] ?? '')).id;
      return null;
    }) as unknown as FindFirst);

    // when
    const asked = await followUpOf(ticketIds[0] ?? '');

    // then
    expect(asked.id).toBe(other);
    expect(await queuedOf(ticketIds[0] ?? '')).toEqual([{ id: other }]);
  });
});

// What a finished session is linked to: the ticket it followed up, the ticket it claims.
interface FollowUpLink {
  followUpTicketId?: string;
  claims?: string;
}

describe('A ticket whose pull request is open, followed on its tracker (D82), on a migrated PostgreSQL database', () => {
  const tickets = () =>
    new PrismaFollowedTicketRepository(
      db.prisma,
      new TicketMapper(
        new TicketSessionsUtils(),
        new BuildStateUtils(),
        new PlannedTicketUtils(new TicketBranchUtils()),
        new CodeHostsService([], new RepositoryUrlUtils()),
        new OwnerUtils(),
        new OptionalUtils(),
      ),
      db.writer,
      new TicketWaitingUtils(),
    );

  // A session that started five minutes before it ended.
  const ended = async (finishedAt: string, link: FollowUpLink) => {
    const actor = await db.prisma.actor.findFirstOrThrow({ select: { id: true } });
    const run = await db.prisma.run.create({
      data: {
        ...developer,
        actorId: actor.id,
        projectId,
        slot: 1,
        trigger: 'schedule',
        status: 'succeeded',
        startedAt: new Date(new Date(finishedAt).getTime() - 5 * 60_000),
        finishedAt: new Date(finishedAt),
        followUpTicketId: link.followUpTicketId,
      },
      select: { id: true },
    });
    await (link.claims &&
      db.prisma.runTicket.create({ data: { runId: run.id, ticketId: link.claims } }));
  };

  test('Given a project that follows comments, when the answer listener selects its tickets, then those with their pull request open are among them', async () => {
    // given
    const actor = await db.prisma.actor.findFirstOrThrow({ select: { id: true } });
    await db.prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
    await db.prisma.projectConfiguration.create({
      data: { projectId, actorId: actor.id, followComments: true },
    });

    // when
    const followed = await tickets().waitingForAnswers(developer);

    // then
    expect(followed.map(({ ticket }) => ticket.key).sort()).toEqual(['PAY-1', 'PAY-2']);
  });

  // The project enabled, its resolver following its comments.
  const followTheProject = async () => {
    const actor = await db.prisma.actor.findFirstOrThrow({ select: { id: true } });
    await db.prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
    await db.prisma.projectConfiguration.upsert({
      where: { projectId_actorId: { projectId, actorId: actor.id } },
      create: { projectId, actorId: actor.id, followComments: true },
      update: { followComments: true },
    });
  };

  test("Given the project's Tickets on a tracker's site, when the answer listener selects its tickets, then each comes with the project's name and that tracker, in the same query (D192)", async () => {
    // given: the project's Tickets on no tracker yet
    await followTheProject();
    const before = await tickets().waitingForAnswers(developer);
    const { id: connectorId } = await db.prisma.connector.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        key: 'jira-of-acme',
        name: 'Jira of Acme',
        description: '',
        kind: 'api',
        authMode: 'credential',
        authScheme: 'basic',
        tracker: 'jira',
        url: 'https://acme.atlassian.net',
      },
      select: { id: true },
    });
    await db.prisma.projectConnector.create({
      data: { projectId, connectorId, role: 'tickets', projectKey: 'PAY' },
    });

    // when
    const followed = await tickets().waitingForAnswers(developer);

    // then
    const site = {
      projectName: 'follow-ups',
      tickets: {
        connectorName: 'Jira of Acme',
        tracker: 'jira',
        builtIn: false,
        url: 'https://acme.atlassian.net',
      },
    };
    const none = { projectName: 'follow-ups', tickets: null };
    expect(before.map(({ trackerSite }) => trackerSite)).toEqual([none, none]);
    expect(followed.map(({ trackerSite }) => trackerSite)).toEqual([site, site]);
  });

  test('Given tickets waiting for their member, one with its pull request known and one with none, when the pull request watch reads its tickets, then it follows the first alone, beside those it followed (D210)', async () => {
    // given
    await followTheProject();
    const before = (await tickets().toSync(developer)).map(({ key }) => key);
    await db.prisma.ticket.createMany({
      data: [waitingTicketOf('PAY-901', 91), waitingTicketOf('PAY-902', null)],
    });

    // when
    const followed = (await tickets().toSync(developer)).map(({ key }) => key);

    // then
    expect(followed.filter((key) => !before.includes(key))).toEqual(['PAY-901']);
    await db.prisma.ticket.deleteMany({ where: { key: { in: ['PAY-901', 'PAY-902'] } } });
  });

  test('Given the project followed, then turned off, then absent from its machine, then following no comments, when the pull request watch reads its tickets, then each record says whether its comments are listened to (D192)', async () => {
    // given
    await followTheProject();
    const read = async () =>
      (await tickets().toSync(developer)).map(
        ({ projectEnabled, projectPresent, commentsFollowed }) => ({
          projectEnabled,
          projectPresent,
          commentsFollowed,
        }),
      );
    const followed = await read();
    await db.prisma.project.update({ where: { id: projectId }, data: { enabled: false } });
    const turnedOff = await read();
    await db.prisma.project.update({ where: { id: projectId }, data: { present: false } });
    const absent = await read();
    await db.prisma.project.update({ where: { id: projectId }, data: { present: true } });
    await db.prisma.projectConfiguration.updateMany({
      where: { projectId },
      data: { followComments: false },
    });
    const unfollowed = await read();
    await followTheProject();

    // then
    const record = (
      projectEnabled: boolean,
      projectPresent: boolean,
      commentsFollowed: boolean,
    ) => ({
      projectEnabled,
      projectPresent,
      commentsFollowed,
    });
    expect({ followed, turnedOff, absent, unfollowed }).toEqual({
      followed: [record(true, true, true), record(true, true, true)],
      turnedOff: [record(false, true, true), record(false, true, true)],
      absent: [record(false, false, true), record(false, false, true)],
      unfollowed: [record(false, true, false), record(false, true, false)],
    });
  });

  test('Given a claim that ended at 10:00 and a review at 11:00, when a follow-up of the ticket is read to be prepared, then its session reads the tracker since the one that ended last started, 10:55, whichever way it was linked', async () => {
    // given
    const ticketId = ticketIds[0] ?? '';
    await ended('2026-10-14T10:00:00.000Z', { claims: ticketId });
    await ended('2026-10-14T11:00:00.000Z', { followUpTicketId: ticketId });
    await ended('2026-10-14T12:00:00.000Z', { followUpTicketId: ticketIds[1] ?? '' });
    const queued = await followUpOf(ticketId);

    // when
    const plannable = (await runs.queue.queued()).find((run) => run.id === queued.id);

    // then
    expect(plannable?.followUpTicket?.trackerSince).toEqual(new Date('2026-10-14T10:55:00.000Z'));
  });
});
