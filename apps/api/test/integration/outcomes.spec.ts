import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import type { BuilderService } from '../../src/builder/builder.service';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { MINUTE_MS } from '../../src/common/common.constants';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { DomainEventsService } from '../../src/domain-events/domain-events.service';
import { DomainEventsUtils } from '../../src/domain-events/utils/domain-events.utils';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';
import { OutcomesNotAllowed } from '../../src/outcomes/outcomes.errors';
import { OutcomesMapper } from '../../src/outcomes/outcomes.mapper';
import { OutcomesService } from '../../src/outcomes/outcomes.service';
import type { OutcomesQuery } from '../../src/outcomes/outcomes.types';
import { OutcomeDaysUtils } from '../../src/outcomes/utils/outcome-days.utils';
import { OutcomeFiguresUtils } from '../../src/outcomes/utils/outcome-figures.utils';
import { OutcomesAccessUtils } from '../../src/outcomes/utils/outcomes-access.utils';
import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import { runRepositoriesOver } from '../runs/run-repositories';
import {
  addMember,
  createProject,
  developer,
  developerMember,
  migratedDatabase,
  signedInAs,
  tenancyOver,
  type TestDatabase,
} from './database';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// Outcomes (D149) over a range of days, through the real repositories of the modules that own each
// fact: a period counts each merged ticket over its whole life — its spend by agent, its pull
// request, its time to merge, its waits —, a week's buckets start on their Monday, a session falls
// on each viewer's own day, a team counts a member on her days in it, the organization every
// member, and a member who is no admin reads only their own.
//
// Outcomes (D149, GET /api/outcomes) through the real repositories of the modules that own
// each fact, on a migrated PostgreSQL database: a ticket started with its own plan and one of a plan
// of Plans, both merged on Tuesday 17 November 2026, their sessions, follow-ups, human actions and pull
// request, and a wait for an offline machine; a member who left the team; a session at midnight.

let db: TestDatabase;
let service: OutcomesService;

// Tuesday 17 November 2026 at noon UTC, 13:00 in Rome.
const TUESDAY = new Date('2026-11-17T12:00:00Z');
const at = (minutes: number) => new Date(TUESDAY.getTime() + minutes * MINUTE_MS);

const ids = {
  project: '',
  planner: '',
  resolver: '',
  ownPlan: '',
  sharedPlan: '',
  ivy: '',
  zoe: '',
};

// The week of that Tuesday, by day, in Rome.
const WEEK: OutcomesQuery = {
  scope: 'member',
  from: '2026-11-16',
  to: '2026-11-22',
  bucket: 'day',
  tz: 'Europe/Rome',
};

// The same week read in another time zone.
const weekIn = (tz: string): OutcomesQuery => ({
  scope: 'member',
  from: WEEK.from,
  to: WEEK.to,
  bucket: WEEK.bucket,
  tz,
});

const ofQuery = (
  scope: OutcomesQuery['scope'],
  id: string | undefined,
  rest = WEEK,
): OutcomesQuery => ({
  scope,
  id,
  from: rest.from,
  to: rest.to,
  bucket: rest.bucket,
  tz: rest.tz,
});

beforeAll(async () => {
  db = await migratedDatabase();
  const runRows = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: db.transactions,
  });
  const builderRows = new PrismaBuilderTicketRepository(
    db.prisma,
    new BuilderTicketMapper(
      new JsonUtils(),
      new BuilderTimelineUtils(),
      new TicketSessionsUtils(),
      new OwnerUtils(),
    ),
    new BuilderFlowUtils(new OptionalUtils()),
    new PrismaErrorsUtils(),
    db.transactions,
    db.writer,
    new PeriodSqlUtils(),
  );
  const actionRows = new PrismaHumanActionRepository(
    db.prisma,
    new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
    new PaginationUtils(),
    db.transactions,
    new PrismaErrorsUtils(),
    new OptionalUtils(),
    db.writer,
  );
  const ticketRows = new PrismaTicketRepository(
    db.prisma,
    new TicketMapper(
      new TicketSessionsUtils(),
      new BuildStateUtils(),
      new PlannedTicketUtils(new TicketBranchUtils()),
      new CodeHostsService([], new RepositoryUrlUtils()),
      new OwnerUtils(),
      new OptionalUtils(),
    ),
    new PaginationUtils(),
    new PrismaErrorsUtils(),
    db.writer,
    new TicketEventsUtils(),
    new TicketWaitingUtils(),
    db.transactions,
  );
  const tenancy = tenancyOver(db.prisma);
  const figures = new OutcomeFiguresUtils();
  service = new OutcomesService(
    tenancy.teams,
    tenancy.members,
    tenancy.tenants,
    { mergedWithin: builderRows.mergedWithin.bind(builderRows) } as unknown as BuilderService,
    {
      spendWithin: runRows.views.spendWithin.bind(runRows.views),
      ofBuilderTickets: runRows.views.ofBuilderTickets.bind(runRows.views),
      spansOf: runRows.views.spansOf.bind(runRows.views),
    } as unknown as RunQueriesService,
    { ownersOf: ticketRows.ownersOf.bind(ticketRows) } as unknown as TicketQueriesService,
    { countsByKey: actionRows.countsByKey.bind(actionRows) } as unknown as HumanActionsService,
    new DomainEventsService(
      db.outbox,
      new EventEmitter2(),
      new DomainEventsUtils(),
      new ErrorUtils(),
    ),
    new OutcomesAccessUtils(new MemberRolesUtils()),
    new OutcomeDaysUtils(),
    figures,
    new OutcomesMapper(figures),
  );
  ids.project = (await createProject(db.prisma, 'outcomes')).id;
  ids.planner = (await actor('planner')).id;
  ids.resolver = (await actor('resolver')).id;
  ids.ownPlan = (await plan('Show the fee')).id;
  ids.sharedPlan = (await plan('Refunds')).id;
  // The member has been in Development since January: the seed's row would start today.
  await db.prisma.teamMember.updateMany({
    where: { memberId: developer.memberId },
    data: { joinedAt: new Date('2026-01-01T00:00:00Z') },
  });
  // The organization's tenant was made late on 4 January in UTC: the 5th in Rome, where All time
  // begins (its history begins with its tenant).
  await db.prisma.tenant.update({
    where: { id: developer.tenantId },
    data: { createdAt: new Date('2026-01-04T23:30:00Z') },
  });
  await seedWork();
}, 60_000);

afterAll(() => db.close());

const actor = (type: 'planner' | 'resolver') =>
  db.prisma.actor.create({ data: { type, name: type, description: '' }, select: { id: true } });

const plan = (title: string) =>
  db.prisma.plan.create({
    data: { tenantId: developer.tenantId, ownerId: developer.memberId, title },
    select: { id: true },
  });

const planTicket = (planId: string, title: string) =>
  db.prisma.planTicket.create({
    data: {
      planId,
      projectId: ids.project,
      position: 1,
      type: 'story',
      title,
      impactedService: 'checkout',
      storyPoints: 1,
      description: '',
    },
    select: { id: true },
  });

// The plan a merged Builder ticket came from, and its ticket there: both null for one of no plan.
interface PlanLink {
  planId: string | null;
  planTicketId: string | null;
}

// A Builder ticket of the member started an hour before its merge Step was done.
const mergedTicket = async (key: string, link: PlanLink, mergedAt: Date) => {
  const ticket = await db.prisma.builderTicket.create({
    data: {
      tenantId: developer.tenantId,
      ownerId: developer.memberId,
      createdAt: new Date(mergedAt.getTime() - 60 * MINUTE_MS),
      key,
      summary: key,
      projectId: ids.project,
      planId: link.planId,
      planTicketId: link.planTicketId,
      status: 'done',
    },
    select: { id: true },
  });
  await db.prisma.builderTicketStep.create({
    data: { builderTicketId: ticket.id, step: 'merge', state: 'done', finishedAt: mergedAt },
  });
};

// What a session is linked to: a plan, a ticket of it, a ticket it followed up.
interface RunLink {
  planId?: string;
  planTicketId?: string;
  followUpTicketId?: string;
}

// When a session was queued, started and finished.
interface RunSpan {
  queuedAt: Date;
  startedAt: Date;
  finishedAt: Date;
}

// A session of a member — the signed-in one unless named — that ran then, with what links it to its
// ticket.
const session = (
  actorId: string,
  costUsd: number,
  link: RunLink,
  span: RunSpan,
  memberId = developer.memberId,
) =>
  db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId,
      actorId,
      slot: 1,
      trigger: 'manual',
      status: 'succeeded',
      costUsd,
      planId: link.planId ?? null,
      planTicketId: link.planTicketId ?? null,
      followUpTicketId: link.followUpTicketId ?? null,
      queuedAt: span.queuedAt,
      startedAt: span.startedAt,
      finishedAt: span.finishedAt,
    },
    select: { id: true },
  });

const ranOnTuesday = { queuedAt: at(0), startedAt: at(1), finishedAt: at(2) };

// An event of the outbox written then.
const event = (name: string, createdAt: Date, payload: Record<string, string | null>) =>
  db.prisma.domainEvent.create({
    data: {
      tenantId: developer.tenantId,
      name,
      subjectKey: null,
      createdAt,
      payload: { name, payload },
    },
  });

const runPayload = (runId: string, code: string | null) => ({
  runId,
  actorType: 'planner',
  status: 'queued',
  projectId: null,
  planId: ids.ownPlan,
  planTicketId: null,
  followUpTicketId: null,
  error: null,
  code,
});

const seedWork = async (): Promise<void> => {
  // ACME-1, started with a plan of its own: its planner, its resolver on T1, a review.
  const ownT1 = await planTicket(ids.ownPlan, 'Show the fee');
  await mergedTicket('ACME-1', { planId: ids.ownPlan, planTicketId: null }, TUESDAY);
  const planner = await session(
    ids.planner,
    10,
    { planId: ids.ownPlan },
    {
      queuedAt: at(-10),
      startedAt: at(-7),
      finishedAt: at(-5),
    },
  );
  await session(ids.resolver, 20, { planTicketId: ownT1.id }, ranOnTuesday);
  const delivery = await db.prisma.ticket.create({
    data: {
      tenantId: developer.tenantId,
      ownerId: developer.memberId,
      projectId: ids.project,
      key: 'ACME-1',
      slot: 1,
      status: 'merged',
    },
    select: { id: true },
  });
  await session(ids.resolver, 5, { followUpTicketId: delivery.id }, ranOnTuesday);
  // Its pull request merged on Tuesday too.
  await event('TicketStatusChanged', at(30), {
    ticketId: delivery.id,
    projectId: ids.project,
    status: 'merged',
  });
  for (const message of ['Answer the question', 'Review the plan']) {
    await db.prisma.humanAction.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        projectId: ids.project,
        ticketKey: 'ACME-1',
        message,
      },
    });
  }
  // ACME-2, a ticket of the plan of Plans: the plan's planner is shared, never its own.
  const sharedT1 = await planTicket(ids.sharedPlan, 'Refunds');
  await mergedTicket('ACME-2', { planId: null, planTicketId: sharedT1.id }, TUESDAY);
  await session(ids.planner, 30, { planId: ids.sharedPlan }, ranOnTuesday);
  await session(ids.resolver, 15, { planTicketId: sharedT1.id }, ranOnTuesday);
  // ACME-1's planner waited 3 minutes for the member's Runner, offline, before it started.
  await event('RunBlocked', at(-10), runPayload(planner.id, 'runner_offline'));
  await event('RunStarted', at(-7), runPayload(planner.id, null));
  // Ivy was in Development until Monday at 10:00 UTC: her session of that morning counts for the team,
  // the one of Tuesday only for her.
  ids.ivy = await addMember(db.prisma, 'ivy');
  await db.prisma.teamMember.create({
    data: {
      teamId: DEVELOPMENT_SEED.teamId,
      memberId: ids.ivy,
      role: 'member',
      joinedAt: new Date('2026-11-02T00:00:00Z'),
      leftAt: new Date('2026-11-16T10:00:00Z'),
    },
  });
  await session(
    ids.resolver,
    4,
    {},
    {
      queuedAt: new Date('2026-11-16T08:00:00Z'),
      startedAt: new Date('2026-11-16T08:01:00Z'),
      finishedAt: new Date('2026-11-16T09:00:00Z'),
    },
    ids.ivy,
  );
  await session(ids.resolver, 9, {}, ranOnTuesday, ids.ivy);
  // Zoe's session ended at 23:30 UTC on Monday: Tuesday in Rome.
  ids.zoe = await addMember(db.prisma, 'zoe');
  await session(
    ids.resolver,
    7,
    {},
    {
      queuedAt: new Date('2026-11-16T23:00:00Z'),
      startedAt: new Date('2026-11-16T23:01:00Z'),
      finishedAt: new Date('2026-11-16T23:30:00Z'),
    },
    ids.zoe,
  );
};

const zero = { merged: 0, spentUsd: 0, sessions: 0, costPerMergedTicketUsd: null };

describe('Outcomes over a range of days, through the real repositories (D149)', () => {
  test('Given two tickets merged on Tuesday, when the member reads their own week by day, then the period counts both over their whole lives, its spend by agent, the pull request, the time to merge and the wait, Tuesday holds them, and the week before is empty', async () => {
    const view = await service.get(developerMember, WEEK);

    expect(view.subject).toEqual({
      kind: 'member',
      id: developer.memberId,
      name: 'developer@localhost',
    });
    expect(view.breakdown).toEqual([]);
    expect(view.current).toMatchObject({ from: '2026-11-16', to: '2026-11-22' });
    expect(view.current.totals).toEqual({
      spentUsd: 80,
      spentOnMergedUsd: 50,
      spentByAgent: [
        { agent: 'triage', spentUsd: 0 },
        { agent: 'resolver', spentUsd: 40 },
        { agent: 'planner', spentUsd: 40 },
        { agent: 'publisher', spentUsd: 0 },
      ],
      sessions: 5,
      merged: 2,
      pullRequestsMerged: 1,
      timeToMergeMedianMs: 60 * MINUTE_MS,
      costPerMergedTicketUsd: 25,
      followUpsPerTicket: 0.5,
      humanActionsPerTicket: 1,
      interruptedSessions: 0,
      runnerWaitMedianMs: 3 * MINUTE_MS,
    });
    expect(view.current.series.map((point) => point.start)).toEqual([
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
    ]);
    expect(view.current.series.map((point) => point.figures.merged)).toEqual([0, 2, 0, 0, 0, 0, 0]);
    expect(view.previous).toMatchObject({ from: '2026-11-09', to: '2026-11-15', totals: zero });
    expect(view.previous.series).toHaveLength(7);
    expect(view.runnerWaitSince).toBe(at(-10).toISOString());
    expect(view.historyFrom).toBe('2026-01-05');
  });

  test('Given a period from a Wednesday by week, when it is read, then its first bucket starts on that Monday and holds only its own days: Tuesday falls in the previous period, in the same week', async () => {
    const view = await service.get(
      developerMember,
      ofQuery('member', undefined, {
        scope: 'member',
        from: '2026-11-18',
        to: '2026-11-24',
        bucket: 'week',
        tz: 'Europe/Rome',
      }),
    );

    expect(view.current.series.map((point) => [point.start, point.figures.merged])).toEqual([
      ['2026-11-16', 0],
      ['2026-11-23', 0],
    ]);
    expect(view.previous.series.map((point) => [point.start, point.figures.merged])).toEqual([
      ['2026-11-09', 0],
      ['2026-11-16', 2],
    ]);
    expect(view.previous.totals.merged).toBe(2);
  });

  test("Given a session that ended at 23:30 UTC on Monday, when it is read in Rome and in UTC, then it falls on each viewer's own day", async () => {
    const daysOf = async (tz: string) =>
      (await service.get(developerMember, ofQuery('member', ids.zoe, weekIn(tz)))).current.series
        .filter((point) => point.figures.spentUsd > 0)
        .map((point) => point.start);

    expect(await daysOf('Europe/Rome')).toEqual(['2026-11-17']);
    expect(await daysOf('UTC')).toEqual(['2026-11-16']);
  });

  test('Given a team a member left on Monday morning, when its admin reads it, then she counts on her days in it only, and a row per member who was in it', async () => {
    const view = await service.get(developerMember, ofQuery('team', DEVELOPMENT_SEED.teamId));

    expect(view.subject).toEqual({
      kind: 'team',
      id: DEVELOPMENT_SEED.teamId,
      name: DEVELOPMENT_SEED.teamName,
    });
    expect(view.current.totals).toMatchObject({ spentUsd: 84, sessions: 6, merged: 2 });
    expect(
      view.breakdown.map((row) => [row.subject.name, row.figures.spentUsd, row.figures.merged]),
    ).toEqual([
      ['developer@localhost', 80, 2],
      ['ivy', 4, 0],
    ]);
  });

  test('Given the organization, when its admin reads it, then every member counts whatever their teams, and a row per team', async () => {
    const view = await service.get(developerMember, ofQuery('organization', undefined));

    expect(view.subject).toEqual({
      kind: 'organization',
      id: developer.tenantId,
      name: null,
    });
    expect(view.current.totals).toMatchObject({ spentUsd: 100, sessions: 8, merged: 2 });
    expect(view.breakdown).toEqual([
      expect.objectContaining({
        subject: { kind: 'team', id: DEVELOPMENT_SEED.teamId, name: DEVELOPMENT_SEED.teamName },
      }),
    ]);
  });

  test('Given sessions their machine or the service interrupted, said in today’s words or in those of a former version, and one its harness failed, when they are counted, then every interruption counts and the failure does not (D205)', async () => {
    const memberId = await addMember(db.prisma, 'max');
    const ended = (error: string, slot: number) =>
      db.prisma.run.create({
        data: {
          tenantId: developer.tenantId,
          memberId,
          actorId: ids.resolver,
          slot,
          trigger: 'manual',
          status: 'failed',
          error,
          queuedAt: ranOnTuesday.queuedAt,
          startedAt: ranOnTuesday.startedAt,
          finishedAt: ranOnTuesday.finishedAt,
        },
        select: { id: true },
      });
    await ended('The service stopped while the run was in progress', 1);
    await ended('The machine stopped while the run was in progress', 2);
    await ended('The machine was revoked while the run was in progress', 3);
    await ended('The Runner stopped while the run was in progress', 4);
    await ended('The Runner was revoked while the run was in progress', 5);
    await ended('The harness exited with code 1 without a result', 6);

    const max = signedInAs({ tenantId: developer.tenantId, memberId });
    const view = await service.get(max, ofQuery('member', undefined));

    expect(view.current.totals).toMatchObject({ sessions: 6, interruptedSessions: 5 });
  });

  test('Given a session that ran and one cancelled on Tuesday before it started, when they are counted, then only the one that ran is a session, as Settings › Harness counts them', async () => {
    const memberId = await addMember(db.prisma, 'noa');
    await session(ids.resolver, 6, {}, ranOnTuesday, memberId);
    await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId,
        actorId: ids.resolver,
        slot: 2,
        trigger: 'manual',
        status: 'cancelled',
        queuedAt: ranOnTuesday.queuedAt,
        startedAt: null,
        finishedAt: ranOnTuesday.finishedAt,
      },
    });

    const noa = signedInAs({ tenantId: developer.tenantId, memberId });
    const view = await service.get(noa, ofQuery('member', undefined));

    expect(view.current.totals).toMatchObject({ spentUsd: 6, sessions: 1 });
  });

  test('Given a member who is no admin, when they ask for the team, the organization or a colleague, then each is refused; their own is read', async () => {
    const lin = signedInAs({
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'lin'),
    });

    for (const query of [
      ofQuery('team', DEVELOPMENT_SEED.teamId),
      ofQuery('organization', undefined),
      ofQuery('member', developer.memberId),
    ]) {
      await expect(service.get(lin, query)).rejects.toBeInstanceOf(OutcomesNotAllowed);
    }
    await expect(service.get(lin, ofQuery('member', undefined))).resolves.toMatchObject({
      current: { totals: zero },
    });
  });
});
