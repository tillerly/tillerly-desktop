import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import { BuilderTicketNotFound } from '../../src/builder/builder.errors';
import type { BuilderService } from '../../src/builder/builder.service';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { assertFound } from '../../src/common/assert';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { CurrentMember } from '../../src/members/members.interface';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';
import { PlanNotFound } from '../../src/plans/plans.errors';
import type { PlanRecord } from '../../src/plans/plans.interface';
import type { PlansService } from '../../src/plans/plans.service';
import { PrismaPlanDraftRepository } from '../../src/plans/drafts/prisma/prisma-plan-draft.repository';
import { PlanQueriesService } from '../../src/plans/plan-queries.service';
import type { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import type { ProjectQueriesService } from '../../src/projects/project-queries.service';
import { planningOver, type TestPlanning } from './planning-over';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ReassignMapper } from '../../src/reassign/reassign.mapper';
import { ReassignService } from '../../src/reassign/reassign.service';
import { AssigneeRulesUtils } from '../../src/reassign/utils/assignee-rules.utils';
import { OpenWorkUtils } from '../../src/reassign/utils/open-work.utils';
import { ProjectMovesUtils } from '../../src/reassign/utils/project-moves.utils';
import { ReassignSlotsUtils } from '../../src/reassign/utils/reassign-slots.utils';
import type { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { DEFAULT_PROMPT } from '../runs/run-prompt-fixtures';
import { runQueueOver } from '../runs/run-queue-fixtures';
import type { RunQueueRepository } from '../../src/runs/queue/run-queue.repository';
import type { RunLifecycleRepository } from '../../src/runs/run-lifecycle.repository';
import type { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import type { RunPlannerService } from '../../src/runs/planning/run-planner.service';
import { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { Runner } from '../../src/runs/runner.port';
import type { PlannableRun } from '../../src/runs/runs.interface';
import type { RunnerConnectListener } from '../../src/runs/runs.types';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { OwnerRef, TenantRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import {
  addMember,
  currentMember,
  developerMember,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
} from './database';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// Reassign (D59) over a migrated PostgreSQL database: the real ReassignService, the real repositories of the
// plans, the Builder tickets, the resolvers' tickets, the human actions, the sessions and the
// projects, all on the file's one unit of work, and the real members with their teams. The modules'
// services are what forwards to those repositories; the Runners are connected as each test says.
//
// Marco owns the work and is in Payments, with Bea (its admin), Lucia, Carlo and Paolo; Sara is in
// Checkout. Each has a project of acme/checkout and acme/payments, but Paolo, who has only the first.

const tenantId = DEVELOPMENT_SEED.organizationId;

let db: TestDatabase;
let reassign: ReassignService;
let queue: RunQueueService;
let builderRows: PrismaBuilderTicketRepository;
let planning: TestPlanning;
let planRows: PrismaPlanRepository;
let runRows: RunRepositories;
let resolverId: string;
let plannerId: string;
const members: Partial<Record<string, string>> = {};
const projects: Record<string, string> = {};
let nextKey = 1;

const owner = (name: string): OwnerRef => ({ tenantId, memberId: members[name] ?? '' });
const signedIn = (name: string): Promise<CurrentMember> =>
  currentMember(db.prisma, members[name] ?? '');
const projectOf = (name: string, repository: string) => projects[`${name}:${repository}`] ?? '';

const team = async (name: string, roles: Record<string, 'admin' | 'member'>) => {
  const { id } = await db.prisma.team.create({
    data: { organizationId: tenantId, name },
    select: { id: true },
  });
  for (const [member, role] of Object.entries(roles)) {
    await db.prisma.teamMember.create({
      data: { teamId: id, memberId: members[member] ?? '', role },
    });
  }
};

const addProject = async (member: string, repository: string) => {
  const { id } = await db.prisma.project.create({
    data: {
      tenantId,
      memberId: members[member] ?? '',
      name: repository,
      path: `/repos/${member}/${repository}`,
      remoteUrl: `git@bitbucket.org:acme/${repository}.git`,
      codeHost: 'bitbucket',
      codeHostRepo: `acme/${repository}`,
    },
    select: { id: true },
  });
  projects[`${member}:${repository}`] = id;
};

const actorOf = async (type: 'resolver' | 'planner') =>
  (
    (await db.prisma.actor.findUnique({ where: { type }, select: { id: true } })) ??
    (await db.prisma.actor.create({
      data: { type, name: type, description: '' },
      select: { id: true },
    }))
  ).id;

// A human action of Marco's, written past the service: its ticket and project, the slot it is on, done
// or not.
interface ActionFields {
  ticketKey: string;
  projectId: string;
  actorType: 'resolver' | null;
  slot: number | null;
  done: boolean;
}

// A session of Marco's, written past the service: its actor and slot, its project, queued unless said,
// and what links it to a plan or a ticket.
interface RunFields {
  actorId: string;
  slot: number;
  projectId: string | null;
  status?: 'queued' | 'running';
  planId?: string;
  planTicketId?: string;
  followUpTicketId?: string;
}

// Marco's plan with its open work and what is done of it: its first ticket (t1) in the Builder with
// its resolvers' ticket in review (its branch, its pull request), a human action and a review queued
// on it; the second (t2) queued for its implementation, with the publisher's human action; the third
// (t3) done, its ticket merged, a human action of its resolver still open on his resolver 5; the
// planner's turn queued. The ids of what the tests read.
const marcosWork = async () => {
  const [k1, k2, k3] = [0, 1, 2].map(() => `PAY-${nextKey++}`);
  const marco = members.marco ?? '';
  const checkout = projectOf('marco', 'checkout');
  const payments = projectOf('marco', 'payments');
  const plan = await db.prisma.plan.create({
    data: {
      tenantId,
      ownerId: marco,
      title: `Checkout fees ${k1}`,
      status: 'published',
      harnessSessionId: 'session-on-marcos-machine',
      documentationProjectId: checkout,
      projects: { create: [{ projectId: checkout }, { projectId: payments }] },
    },
    select: { id: true },
  });
  const planTicket = (key: string, projectId: string, position: number) =>
    db.prisma.planTicket.create({
      data: {
        planId: plan.id,
        projectId,
        position,
        type: 'story',
        title: `Show the fee ${key}`,
        impactedService: 'checkout',
        storyPoints: 3,
        description: '## Context',
        ticketKey: key,
      },
      select: { id: true },
    });
  const [t1, t2, t3] = [
    await planTicket(k1, checkout, 1),
    await planTicket(k2, payments, 2),
    await planTicket(k3, checkout, 3),
  ];
  const builderTicket = (key: string, planTicketId: string, status: 'active' | 'done') =>
    db.prisma.builderTicket.create({
      data: {
        tenantId,
        ownerId: marco,
        key,
        summary: key,
        projectId: checkout,
        planTicketId,
        status,
      },
      select: { id: true },
    });
  const active = await builderTicket(k1, t1.id, 'active');
  const done = await builderTicket(k3, t3.id, 'done');
  const delivery = await db.prisma.ticket.create({
    data: {
      tenantId,
      ownerId: marco,
      projectId: checkout,
      key: k1,
      slot: 1,
      status: 'pr_open',
      branch: `feat/${k1}`,
      pullRequestId: 42,
      headCommit: 'abc123',
    },
    select: { id: true },
  });
  const merged = await db.prisma.ticket.create({
    data: {
      tenantId,
      ownerId: marco,
      projectId: checkout,
      key: k3,
      slot: 1,
      status: 'merged',
    },
    select: { id: true },
  });
  const action = (data: ActionFields) =>
    db.prisma.humanAction.create({
      data: {
        tenantId,
        memberId: marco,
        message: 'Choose the rounding',
        ticketKey: data.ticketKey,
        projectId: data.projectId,
        actorType: data.actorType,
        slot: data.slot,
        done: data.done,
      },
      select: { id: true },
    });
  const resolverAction = await action({
    ticketKey: k1,
    projectId: checkout,
    actorType: 'resolver',
    slot: 1,
    done: false,
  });
  const publisherAction = await action({
    ticketKey: k2,
    projectId: payments,
    actorType: null,
    slot: null,
    done: false,
  });
  const doneAction = await action({
    ticketKey: k1,
    projectId: checkout,
    actorType: 'resolver',
    slot: 1,
    done: true,
  });
  const afterMergeAction = await action({
    ticketKey: k3,
    projectId: checkout,
    actorType: 'resolver',
    slot: 5,
    done: false,
  });
  const run = (data: RunFields) =>
    db.prisma.run.create({
      data: {
        tenantId,
        memberId: marco,
        trigger: 'manual',
        status: data.status ?? 'queued',
        actorId: data.actorId,
        slot: data.slot,
        projectId: data.projectId,
        planId: data.planId,
        planTicketId: data.planTicketId,
        followUpTicketId: data.followUpTicketId,
      },
      select: { id: true },
    });
  const review = await run({
    actorId: resolverId,
    slot: 1,
    projectId: checkout,
    followUpTicketId: delivery.id,
  });
  const implementation = await run({
    actorId: resolverId,
    slot: 2,
    projectId: payments,
    planTicketId: t2.id,
  });
  const turn = await run({ actorId: plannerId, slot: 1, projectId: null, planId: plan.id });
  return {
    planId: plan.id,
    keys: { k1, k2, k3 },
    planTickets: { t1: t1.id, t2: t2.id },
    builder: { active: active.id, done: done.id },
    tickets: { delivery: delivery.id, merged: merged.id },
    actions: {
      resolver: resolverAction.id,
      publisher: publisherAction.id,
      done: doneAction.id,
      afterMerge: afterMergeAction.id,
    },
    runs: { review: review.id, implementation: implementation.id, turn: turn.id },
  };
};

// The services of the modules whose rows move, as each forwards to its repository, the queue a test
// gives, and what the plan read before the transaction says of it — as it is, or as a test gives it.
const reassignOver = (
  queueOf: RunQueueService = queue,
  readBefore: (plan: PlanRecord) => PlanRecord | Promise<PlanRecord> = (plan) => plan,
) => {
  const transactions = db.transactions;
  const projectMapper = new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper());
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
    transactions,
  );
  const actionRows = new PrismaHumanActionRepository(
    db.prisma,
    new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
    new PaginationUtils(),
    transactions,
    new PrismaErrorsUtils(),
    new OptionalUtils(),
    db.writer,
  );
  const projectRows = new PrismaProjectRepository(
    db.prisma,
    projectMapper,
    new PrismaErrorsUtils(),
    transactions,
  );
  const plans = {
    getOrThrow: async (tenant: OwnerRef, id: string) =>
      readBefore(assertFound(await planRows.findById(tenant, id), () => new PlanNotFound(id))),
  } as unknown as PlansService;
  const planQueries = new PlanQueriesService(planRows, planning.implementation);
  const builder = {
    openOfPlan: builderRows.openOfPlan.bind(builderRows),
    reassign: builderRows.reassign.bind(builderRows),
  } as unknown as BuilderService;
  const tickets = {
    openOfKeys: ticketRows.openOfKeys.bind(ticketRows),
    reassign: ticketRows.reassign.bind(ticketRows),
  } as unknown as TicketQueriesService;
  const humanActions = {
    openOfKeys: actionRows.openOfKeys.bind(actionRows),
    reassign: actionRows.reassign.bind(actionRows),
  } as unknown as HumanActionsService;
  const runs = {
    activeOfPlanWork: runRows.planWork.activeOfPlanWork.bind(runRows.planWork),
  } as unknown as RunQueriesService;
  const projectsService = {
    allRecords: projectRows.all.bind(projectRows),
    records: projectRows.shown.bind(projectRows),
    recordsOfMembers: projectRows.shownOfMembers.bind(projectRows),
  } as unknown as ProjectQueriesService;
  // Lucia's Runner is connected; nobody else's.
  const presence = {
    // Lucia's person's Runner is connected (D175).
    connectedMembersOf: (_tenant: TenantRef, memberIds: readonly string[]) =>
      Promise.resolve(new Set(memberIds.filter((memberId) => memberId === members.lucia))),
  } as unknown as RunnerPresenceService;
  return new ReassignService(
    transactions,
    plans,
    planQueries,
    builder,
    tickets,
    humanActions,
    runs,
    queueOf,
    projectsService,
    tenancyOver(db.prisma, transactions).members,
    presence,
    new MemberRolesUtils(),
    new AssigneeRulesUtils(),
    new ProjectMovesUtils(),
    new ReassignSlotsUtils(),
    new OpenWorkUtils(),
    new ReassignMapper(),
  );
};

const planOf = (id: string) =>
  db.prisma.plan.findUniqueOrThrow({
    where: { id },
    select: {
      ownerId: true,
      harnessSessionId: true,
      documentationProjectId: true,
      projects: { select: { projectId: true }, orderBy: { projectId: 'asc' } },
      tickets: { select: { projectId: true }, orderBy: { position: 'asc' } },
    },
  });
const builderOf = (id: string) =>
  db.prisma.builderTicket.findUniqueOrThrow({
    where: { id },
    select: { ownerId: true, projectId: true },
  });
const ticketOf = (id: string) =>
  db.prisma.ticket.findUniqueOrThrow({
    where: { id },
    select: {
      ownerId: true,
      projectId: true,
      slot: true,
      status: true,
      branch: true,
      pullRequestId: true,
      headCommit: true,
    },
  });
const actionOf = (id: string) =>
  db.prisma.humanAction.findUniqueOrThrow({
    where: { id },
    select: { memberId: true, projectId: true, slot: true },
  });
const runOf = (id: string) =>
  db.prisma.run.findUniqueOrThrow({
    where: { id },
    select: { memberId: true, projectId: true, slot: true, status: true },
  });

beforeAll(async () => {
  db = await migratedDatabase();
  for (const name of ['marco', 'bea', 'lucia', 'carlo', 'paolo', 'sara']) {
    members[name] = await addMember(db.prisma, name);
  }
  await team('Payments', {
    marco: 'member',
    bea: 'admin',
    lucia: 'member',
    carlo: 'member',
    paolo: 'member',
  });
  await team('Checkout', { sara: 'member' });
  for (const name of ['marco', 'lucia', 'carlo', 'sara']) {
    await addProject(name, 'checkout');
    await addProject(name, 'payments');
  }
  await addProject('paolo', 'checkout');
  resolverId = await actorOf('resolver');
  plannerId = await actorOf('planner');
  // Each member runs three resolvers.
  await db.prisma.actorConfiguration.create({
    data: { actorId: resolverId, tenantId, instances: 3 },
  });
  // Lucia's resolvers 1 and 2 are busy: her least busy is resolver 3, then 1.
  for (const [slot, repository] of [
    [1, 'checkout'],
    [2, 'payments'],
  ] as const) {
    await db.prisma.run.create({
      data: {
        tenantId,
        memberId: members.lucia ?? '',
        actorId: resolverId,
        slot,
        projectId: projectOf('lucia', repository),
        trigger: 'manual',
      },
    });
  }
  const projectMapper = new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper());
  planning = planningOver(db);
  planRows = planning.plans;
  runRows = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: projectMapper,
    transactions: db.transactions,
  });
  builderRows = new PrismaBuilderTicketRepository(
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
  // Nothing is dispatched: the queue waits for the start's reconciliation, which no test runs.
  ({ queue } = runQueueOver({ queue: runRows.queue, lifecycle: runRows.lifecycle }));
  reassign = reassignOver();
});

afterAll(async () => {
  await db.close();
});

describe('Reassign, on a migrated PostgreSQL database (D59)', () => {
  test("Given Marco's plan with its open work, when the admin of Payments reassigns it to Lucia, then everything open moves to her, onto her project of each repository: the plan with its conversation cleared, its Builder ticket told on its timeline, its resolvers' ticket with its branch and pull request on her least busy resolver, its human actions and its review on that resolver, its implementation on the next, the planner's turn on its own slot; what is done or closed stays Marco's", async () => {
    const work = await marcosWork();
    const lucia = members.lucia ?? '';
    const checkout = projectOf('lucia', 'checkout');
    const payments = projectOf('lucia', 'payments');

    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: lucia });

    expect(await planOf(work.planId)).toEqual({
      ownerId: lucia,
      harnessSessionId: null,
      documentationProjectId: checkout,
      projects: [{ projectId: checkout }, { projectId: payments }].sort((a, b) =>
        a.projectId.localeCompare(b.projectId),
      ),
      tickets: [{ projectId: checkout }, { projectId: payments }, { projectId: checkout }],
    });
    expect(await builderOf(work.builder.active)).toEqual({ ownerId: lucia, projectId: checkout });
    expect(await builderOf(work.builder.done)).toEqual({
      ownerId: members.marco,
      projectId: projectOf('marco', 'checkout'),
    });
    expect(await ticketOf(work.tickets.delivery)).toEqual({
      ownerId: lucia,
      projectId: checkout,
      slot: 3,
      status: 'pr_open',
      branch: `feat/${work.keys.k1}`,
      pullRequestId: 42,
      headCommit: 'abc123',
    });
    expect((await ticketOf(work.tickets.merged)).ownerId).toBe(members.marco);
    expect(await actionOf(work.actions.resolver)).toEqual({
      memberId: lucia,
      projectId: checkout,
      slot: 3,
    });
    expect(await actionOf(work.actions.publisher)).toEqual({
      memberId: lucia,
      projectId: payments,
      slot: null,
    });
    expect((await actionOf(work.actions.done)).memberId).toBe(members.marco);
    // Its ticket merged and stayed Marco's: it takes her next least busy resolver, after the one the
    // second ticket's key took for the publisher's action.
    expect(await actionOf(work.actions.afterMerge)).toEqual({
      memberId: lucia,
      projectId: checkout,
      slot: 2,
    });
    expect(await runOf(work.runs.review)).toEqual({
      memberId: lucia,
      projectId: checkout,
      slot: 3,
      status: 'queued',
    });
    expect(await runOf(work.runs.implementation)).toEqual({
      memberId: lucia,
      projectId: payments,
      slot: 1,
      status: 'queued',
    });
    expect(await runOf(work.runs.turn)).toEqual({
      memberId: lucia,
      projectId: null,
      slot: 1,
      status: 'queued',
    });
    expect(
      (await db.outbox.bySubject({ tenantId }, work.keys.k1, 10)).map(({ event }) => event),
    ).toContainEqual({
      name: 'OwnerChanged',
      payload: {
        planId: work.planId,
        from: { id: members.marco, name: 'marco' },
        to: { id: lucia, name: 'lucia' },
      },
    });
  });

  test("Given Marco's plan, when the admin of Payments opens its dialog, then it says what moves and lists the members of Payments: Lucia with her Runner connected, Paolo lacking acme/payments; never Marco, nor Sara of another team", async () => {
    const work = await marcosWork();

    const view = await reassign.assignees(await signedIn('bea'), work.planId);

    expect(view.title).toBe(`Checkout fees ${work.keys.k1}`);
    expect(view.moves).toEqual({
      builderTickets: 1,
      deliveryTickets: 1,
      humanActions: 3,
      queuedSessions: 3,
    });
    expect(view.running).toBe(false);
    // By name: Bea may take it herself, once she has the repositories.
    expect(view.assignees).toEqual([
      {
        id: members.bea,
        name: 'bea',
        teams: ['Payments'],
        runnerOnline: false,
        missingRepositories: ['acme/checkout', 'acme/payments'],
      },
      {
        id: members.carlo,
        name: 'carlo',
        teams: ['Payments'],
        runnerOnline: false,
        missingRepositories: [],
      },
      {
        id: members.lucia,
        name: 'lucia',
        teams: ['Payments'],
        runnerOnline: true,
        missingRepositories: [],
      },
      {
        id: members.paolo,
        name: 'paolo',
        teams: ['Payments'],
        runnerOnline: false,
        missingRepositories: ['acme/payments'],
      },
    ]);
  });

  test("Given Marco's plan, when a colleague of Payments asks, or it goes to Sara of Checkout, to Paolo who lacks a repository, or to Marco himself, then each is refused, in that order of the rules, and nothing moves", async () => {
    const work = await marcosWork();
    const bea = await signedIn('bea');

    await expect(reassign.assignees(await signedIn('carlo'), work.planId)).rejects.toMatchObject({
      code: 'REASSIGN_NOT_ALLOWED',
    });
    await expect(
      reassign.reassign(await signedIn('carlo'), work.planId, { memberId: members.lucia ?? '' }),
    ).rejects.toMatchObject({ code: 'REASSIGN_NOT_ALLOWED' });
    await expect(
      reassign.reassign(bea, work.planId, { memberId: members.sara ?? '' }),
    ).rejects.toMatchObject({ code: 'ASSIGNEE_NOT_ELIGIBLE' });
    await expect(
      reassign.reassign(bea, work.planId, { memberId: members.marco ?? '' }),
    ).rejects.toMatchObject({ code: 'ASSIGNEE_NOT_ELIGIBLE' });
    await expect(
      reassign.reassign(bea, work.planId, { memberId: members.paolo ?? '' }),
    ).rejects.toMatchObject({
      code: 'REASSIGN_REPOSITORIES_MISSING',
      message:
        'paolo has no project of acme/payments: they add it on Settings › Projects, then it can be reassigned to them',
    });

    expect((await planOf(work.planId)).ownerId).toBe(members.marco);
    expect((await ticketOf(work.tickets.delivery)).ownerId).toBe(members.marco);
    expect((await runOf(work.runs.review)).memberId).toBe(members.marco);
  });

  test("Given Marco's plan whose review is running, when it is reassigned, then it is refused REASSIGN_WHILE_RUNNING and nothing moves; an organization admin in none of its teams reassigns it once it ended", async () => {
    const work = await marcosWork();
    await db.prisma.run.update({ where: { id: work.runs.review }, data: { status: 'running' } });

    await expect(
      reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' }),
    ).rejects.toMatchObject({ code: 'REASSIGN_WHILE_RUNNING' });
    expect((await planOf(work.planId)).ownerId).toBe(members.marco);
    expect((await builderOf(work.builder.active)).ownerId).toBe(members.marco);

    await db.prisma.run.update({ where: { id: work.runs.review }, data: { status: 'succeeded' } });
    await reassign.reassign(developerMember, work.planId, { memberId: members.carlo ?? '' });

    expect((await planOf(work.planId)).ownerId).toBe(members.carlo);
  });

  test('Given a Reassign that fails once its plan moved, when the failure comes, then nothing moved and its timeline tells nothing: it is one transaction', async () => {
    const work = await marcosWork();
    const failing = reassignOver({
      leastBusyResolvers: queue.leastBusyResolvers.bind(queue),
      reassignQueued: () => Promise.reject(new Error('the database went away')),
      dispatch: () => Promise.resolve(),
    } as unknown as RunQueueService);

    await expect(
      failing.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' }),
    ).rejects.toThrow('the database went away');

    expect(await planOf(work.planId)).toMatchObject({
      ownerId: members.marco,
      harnessSessionId: 'session-on-marcos-machine',
    });
    expect((await builderOf(work.builder.active)).ownerId).toBe(members.marco);
    expect((await ticketOf(work.tickets.delivery)).ownerId).toBe(members.marco);
    expect((await actionOf(work.actions.resolver)).memberId).toBe(members.marco);
    expect(
      (await db.outbox.bySubject({ tenantId }, work.keys.k1, 10)).map(({ event }) => event?.name),
    ).not.toContain('OwnerChanged');
  });

  test("Given Marco's plan read before a repository and a ticket were added to it, when it is reassigned, then the plan is read again in the transaction: its repository and the human action of that ticket move with it", async () => {
    const work = await marcosWork();
    const payments = projectOf('marco', 'payments');
    // As the plan read before the transaction said it: without acme/payments, nor its second ticket.
    const before = (plan: PlanRecord): PlanRecord => ({
      id: plan.id,
      owner: plan.owner,
      title: plan.title,
      summary: plan.summary,
      status: plan.status,
      epicKey: plan.epicKey,
      createEpic: plan.createEpic,
      harnessSessionId: plan.harnessSessionId,
      implementationRequestedAt: plan.implementationRequestedAt,
      publishedAt: plan.publishedAt,
      documentationProjectId: plan.documentationProjectId,
      builderTicket: plan.builderTicket,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
      projects: plan.projects.filter((project) => project.id !== payments),
      tickets: plan.tickets.filter((ticket) => ticket.ticketKey !== work.keys.k2),
      adrs: plan.adrs,
      domainTerms: plan.domainTerms,
    });

    await reassignOver(queue, before).reassign(await signedIn('bea'), work.planId, {
      memberId: members.lucia ?? '',
    });

    expect((await planOf(work.planId)).projects).toContainEqual({
      projectId: projectOf('lucia', 'payments'),
    });
    expect((await actionOf(work.actions.publisher)).memberId).toBe(members.lucia);
  });

  test('Given a Reassign that another moved first, when it reads the plan again in its transaction, then it is refused PLAN_REASSIGNED_MEANWHILE before anything else — even with a member who lacks a repository', async () => {
    const work = await marcosWork();
    const bea = await signedIn('bea');
    // The second read its plan Marco's, before the first moved it.
    const marcos = assertFound(
      await planRows.findById(bea, work.planId),
      () => new PlanNotFound(''),
    );
    await reassign.reassign(bea, work.planId, { memberId: members.lucia ?? '' });

    await expect(
      reassignOver(queue, () => marcos).reassign(bea, work.planId, {
        memberId: members.paolo ?? '',
      }),
    ).rejects.toMatchObject({ code: 'PLAN_REASSIGNED_MEANWHILE' });
    expect((await planOf(work.planId)).ownerId).toBe(members.lucia);
  });

  test('Given two Reassigns of one plan at once, when both run, then one moves it and the other is refused PLAN_REASSIGNED_MEANWHILE: nothing is left with Marco, nor split between the two', async () => {
    const work = await marcosWork();
    const bea = await signedIn('bea');

    const outcomes = await Promise.allSettled([
      reassign.reassign(bea, work.planId, { memberId: members.lucia ?? '' }),
      reassign.reassign(bea, work.planId, { memberId: members.carlo ?? '' }),
    ]);

    expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(outcomes.find((outcome) => outcome.status === 'rejected')).toMatchObject({
      reason: { code: 'PLAN_REASSIGNED_MEANWHILE' },
    });
    const { ownerId } = await planOf(work.planId);
    expect([members.lucia, members.carlo]).toContain(ownerId);
    expect((await builderOf(work.builder.active)).ownerId).toBe(ownerId);
    expect((await ticketOf(work.tickets.delivery)).ownerId).toBe(ownerId);
    expect((await runOf(work.runs.review)).memberId).toBe(ownerId);
  });

  test("Given Marco's plan whose pull request was declined, when it is reassigned, then its declined Builder ticket and resolvers' ticket move with it, for Lucia to cancel; Marco's discard of the plan afterwards — the end of his cancel — deletes nothing of hers and stops none of her sessions", async () => {
    const work = await marcosWork();
    const marco = owner('marco');
    await db.prisma.builderTicket.update({
      where: { id: work.builder.active },
      data: { status: 'declined' },
    });
    await db.prisma.ticket.update({
      where: { id: work.tickets.delivery },
      data: { status: 'declined' },
    });

    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });

    expect(await builderOf(work.builder.active)).toEqual({
      ownerId: members.lucia,
      projectId: projectOf('lucia', 'checkout'),
    });
    expect(await ticketOf(work.tickets.delivery)).toMatchObject({
      ownerId: members.lucia,
      status: 'declined',
    });

    // Her planner's turn started on her Runner meanwhile.
    await db.prisma.run.update({ where: { id: work.runs.turn }, data: { status: 'running' } });
    await queue.cancelPlanRuns(marco, work.planId);
    await planRows.delete(marco, work.planId);

    expect((await planOf(work.planId)).ownerId).toBe(members.lucia);
    expect((await runOf(work.runs.turn)).status).toBe('running');
    expect((await runOf(work.runs.review)).status).toBe('queued');
  });

  test("Given what Marco's side did not see, when it writes after the Reassign, then the writes that hold his ownership change nothing: his dispatch does not start the session he prepared, his QA Done and his cancel touch nothing of Lucia's", async () => {
    const work = await marcosWork();
    const marco = owner('marco');
    const ticket = assertFound(
      await builderRows.findById(marco, work.builder.active),
      () => new BuilderTicketNotFound(work.builder.active),
    );
    await db.prisma.builderTicketStep.upsert({
      where: { builderTicketId_step: { builderTicketId: work.builder.active, step: 'qa' } },
      create: { builderTicketId: work.builder.active, step: 'qa' },
      update: { state: 'pending' },
    });

    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });

    expect(
      await runRows.lifecycle.start(work.runs.review, {
        owner: marco,
        startedAt: new Date(),
        harnessKey: 'claude',
        harnessVersion: null,
        prompt: DEFAULT_PROMPT,
        model: 'sonnet',
        runTokenHash: 'a1b2c3',
      }),
    ).toBe('not_queued');
    expect(
      await builderRows.applyOwn(marco, {
        ticket,
        reaction: { changes: [{ step: 'qa', state: 'done' }], status: 'done' },
        at: new Date(),
      }),
    ).toBe(0);
    await runRows.lifecycle.cancelOwn(marco, work.runs.implementation, 'Cancelled', new Date());

    expect((await runOf(work.runs.review)).status).toBe('queued');
    expect((await runOf(work.runs.implementation)).status).toBe('queued');
    expect(
      await db.prisma.builderTicket.findUniqueOrThrow({
        where: { id: work.builder.active },
        select: { status: true },
      }),
    ).toEqual({ status: 'active' });
    expect(
      await db.prisma.builderTicketStep.findUniqueOrThrow({
        where: { builderTicketId_step: { builderTicketId: work.builder.active, step: 'qa' } },
        select: { state: true },
      }),
    ).toEqual({ state: 'pending' });
  });
});

describe("A plan's writes hold its owner, on a migrated PostgreSQL database", () => {
  test("Given Marco's plan reassigned to Lucia, when Marco's side writes it as it read it before — its change, a message, a draft saved or deleted, Publish, Implement, a ticket withdrawn or restored — then each matches nothing and changes nothing, while Lucia's change is written", async () => {
    const work = await marcosWork();
    const marco = owner('marco');
    const drafts = new PrismaPlanDraftRepository(
      db.prisma,
      new PrismaErrorsUtils(),
      new OptionalUtils(),
      db.transactions,
    );
    const at = new Date();
    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });
    const before = await db.prisma.plan.findUniqueOrThrow({ where: { id: work.planId } });

    const written = {
      change: await planRows.change(marco, work.planId, {
        title: 'Taken',
        notice: 'The repositories changed',
        addProjectIds: [projectOf('marco', 'checkout')],
      }),
      message: await planning.conversation.addHumanMessage(marco, {
        planId: work.planId,
        content: 'Go on',
        answers: [],
        at,
      }),
      publish: await planning.publishing.startPublishing(marco, {
        planId: work.planId,
        documentationProjectId: null,
      }),
      implement: await planning.implementation.requestImplementation(marco, work.planId, at),
      withdraw: await planning.implementation.withdrawImplementation(
        marco,
        work.planId,
        work.planTickets.t1,
        at,
      ),
      restore: await planning.implementation.restoreImplementation(
        marco,
        work.planId,
        work.planTickets.t2,
      ),
      deleteTicket: await drafts.deleteTicket(
        marco,
        { planId: work.planId, id: work.planTickets.t2 },
        [],
        at,
      ),
      saveAdr: await drafts.saveAdr(marco, work.planId, null, {
        title: 'Round half up',
        tags: ['fees'],
        body: 'Context',
      }),
      saveTerm: await drafts.saveDomainTerm(marco, work.planId, null, {
        term: 'Fee',
        definition: 'What a payment costs.',
      }),
      saveTicket: await drafts.saveTicket(marco, {
        planId: work.planId,
        existingId: work.planTickets.t2,
        data: {
          projectId: projectOf('lucia', 'payments'),
          type: 'story',
          title: 'Taken back',
          impactedService: 'payments',
          storyPoints: 5,
          priority: 'High',
          description: '## Context',
        },
        position: 1,
        changed: true,
        blockedBy: [work.planTickets.t1],
        placements: [],
        at,
      }),
      deleteAdr: await drafts.deleteAdr(marco, { planId: work.planId, id: 'an-adr' }),
      deleteTerm: await drafts.deleteDomainTerm(marco, { planId: work.planId, id: 'a-term' }),
      delete: await planRows.delete(marco, work.planId),
      // The conversation's session of a turn that ended as the plan moved: on Marco's machine.
      session: await planning.conversation.setHarnessSession(
        marco,
        work.planId,
        'session-on-marcos-machine',
      ),
    };

    expect(written).toEqual({
      change: 0,
      message: 0,
      publish: 0,
      implement: 0,
      withdraw: 0,
      restore: 0,
      deleteTicket: 0,
      saveAdr: null,
      saveTerm: null,
      saveTicket: null,
      deleteAdr: 0,
      deleteTerm: 0,
      delete: 0,
      session: undefined,
    });
    expect(await db.prisma.plan.findUniqueOrThrow({ where: { id: work.planId } })).toEqual(before);
    expect(await db.prisma.planTicket.count({ where: { planId: work.planId } })).toBe(3);
    expect(
      await db.prisma.planTicket.findUniqueOrThrow({
        where: { id: work.planTickets.t2 },
        select: { title: true, blockedBy: { select: { blockerId: true } } },
      }),
    ).toEqual({ title: `Show the fee ${work.keys.k2}`, blockedBy: [] });
    expect(await db.prisma.planProject.count({ where: { planId: work.planId } })).toBe(2);
    expect(await db.prisma.planMessage.count({ where: { planId: work.planId } })).toBe(0);
    expect(await db.prisma.planAdr.count({ where: { planId: work.planId } })).toBe(0);
    expect(
      await db.prisma.planTicket.findUniqueOrThrow({
        where: { id: work.planTickets.t1 },
        select: { implementationWithdrawnAt: true },
      }),
    ).toEqual({ implementationWithdrawnAt: null });
    expect(await planRows.change(owner('lucia'), work.planId, { title: 'Lucia’s fees' })).toBe(1);
  });

  test("Given Lucia's plan being published, when she saves a draft, then it is held off with the plan, and nothing is written", async () => {
    const work = await marcosWork();
    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });
    await db.prisma.plan.update({ where: { id: work.planId }, data: { status: 'publishing' } });

    const saved = await new PrismaPlanDraftRepository(
      db.prisma,
      new PrismaErrorsUtils(),
      new OptionalUtils(),
      db.transactions,
    ).saveAdr(owner('lucia'), work.planId, null, {
      title: 'Round half up',
      tags: ['fees'],
      body: 'Context',
    });

    expect(saved).toBeNull();
    expect(await db.prisma.planAdr.count({ where: { planId: work.planId } })).toBe(0);
  });

  test("Given Marco's cancel of his planned Builder ticket, when a Reassign lands between its withdraw and its refusal, then the refusal undoes its own withdraw on Lucia's plan, and never one written at another instant", async () => {
    const work = await marcosWork();
    const marco = owner('marco');
    const cancelledAt = new Date('2026-10-13T10:00:00.000Z');
    const t1 = { planId: work.planId, ticketId: work.planTickets.t1 };
    const t2 = { planId: work.planId, ticketId: work.planTickets.t2 };
    expect(
      await planning.implementation.withdrawImplementation(
        marco,
        work.planId,
        t1.ticketId,
        cancelledAt,
      ),
    ).toBe(1);
    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });
    // Lucia's own withdraw of another ticket, at another instant.
    const hers = new Date('2026-10-13T10:05:00.000Z');
    expect(
      await planning.implementation.withdrawImplementation(
        owner('lucia'),
        work.planId,
        t2.ticketId,
        hers,
      ),
    ).toBe(1);

    await planning.implementation.undoWithdraw(marco, t1, cancelledAt);
    await planning.implementation.undoWithdraw(marco, t2, cancelledAt);

    const withdrawn = await db.prisma.planTicket.findMany({
      where: { planId: work.planId, position: { in: [1, 2] } },
      select: { position: true, implementationWithdrawnAt: true },
      orderBy: { position: 'asc' },
    });
    expect(withdrawn).toEqual([
      { position: 1, implementationWithdrawnAt: null },
      { position: 2, implementationWithdrawnAt: hers },
    ]);
  });

  test("Given a review queued on Marco's merged ticket of the plan, when the plan is reassigned, then the review stays his with its ticket: only the sessions of the tickets that move go", async () => {
    const work = await marcosWork();
    const checkout = projectOf('marco', 'checkout');
    const { id } = await db.prisma.run.create({
      data: {
        tenantId,
        memberId: members.marco ?? '',
        actorId: resolverId,
        slot: 1,
        projectId: checkout,
        followUpTicketId: work.tickets.merged,
        trigger: 'manual',
      },
      select: { id: true },
    });

    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });

    expect(await runOf(id)).toEqual({
      memberId: members.marco,
      projectId: checkout,
      slot: 1,
      status: 'queued',
    });
    expect((await ticketOf(work.tickets.merged)).ownerId).toBe(members.marco);
  });

  test("Given Marco's late turn queued on the plan once it is Lucia's, when Lucia's message queues a turn, then hers is queued, and his is not the one she joins", async () => {
    const work = await marcosWork();
    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });
    // The turn that moved with the plan has ended: Marco's late one is the only one queued.
    await db.prisma.run.update({
      where: { id: work.runs.turn },
      data: { status: 'succeeded', finishedAt: new Date() },
    });
    const late = await db.prisma.run.create({
      data: {
        tenantId,
        memberId: members.marco ?? '',
        actorId: plannerId,
        slot: 1,
        planId: work.planId,
        trigger: 'manual',
      },
      select: { id: true },
    });

    const hers = await queue.enqueuePlanTurn(work.planId, owner('lucia'));

    expect(hers.id).not.toBe(late.id);
    expect((await runOf(hers.id)).memberId).toBe(members.lucia);
  });

  test("Given a session the dispatch drops as no longer its member's, when a Reassign moves it to another member before the drop lands, then it is not cancelled: the drop holds the session's owner", async () => {
    const work = await marcosWork();
    const dropped: string[] = [];
    let connect: RunnerConnectListener = () => Promise.resolve();
    let moved: Promise<void> | null = null;
    // The planner reads Marco's turn as his to drop — and Lucia's as hers to keep; the Reassign lands
    // as it says so.
    const prepare = async (run: PlannableRun) => {
      moved ??= reassign.reassign(await signedIn('bea'), work.planId, {
        memberId: members.lucia ?? '',
      });
      await moved;
      return {
        ok: false,
        reason: 'Nothing left to do',
        cancel: run.owner.memberId === members.marco,
      };
    };
    // The real repositories, but for the one method each test reads.
    const queued = Object.create(runRows.queue) as RunQueueRepository;
    queued.queued = async () =>
      (await runRows.queue.queued()).filter((run) => run.id === work.runs.turn);
    const lifecycle = Object.create(runRows.lifecycle) as RunLifecycleRepository;
    lifecycle.cancelOwn = async (owner, id, reason, at) => {
      await runRows.lifecycle.cancelOwn(owner, id, reason, at);
      dropped.push(id);
    };
    const { reconciliation } = runQueueOver({
      queue: queued,
      lifecycle,
      planner: { prepare } as unknown as RunPlannerService,
      dispatcher: { heldIds: () => [] } as unknown as RunDispatchService,
      runner: {
        onConnect: (listener: RunnerConnectListener) => {
          connect = listener;
        },
        onChange: () => undefined,
      } as unknown as Runner,
    });
    reconciliation.onApplicationBootstrap();

    await connect({ userId: 'user-of-marco', owners: [owner('marco')], runs: [] });
    await vi.waitFor(() => expect(dropped).toEqual([work.runs.turn]));

    expect(await runOf(work.runs.turn)).toMatchObject({
      memberId: members.lucia,
      status: 'queued',
    });
  });

  test('Given a plan deleted after its Reassign read it, when the Reassign reads it again in its transaction, then it is refused PLAN_NOT_FOUND, not as reassigned meanwhile', async () => {
    const { id } = await db.prisma.plan.create({
      data: {
        tenantId,
        ownerId: members.marco ?? '',
        title: 'Deleted meanwhile',
        projects: { create: [{ projectId: projectOf('marco', 'checkout') }] },
      },
      select: { id: true },
    });
    const deletedOnceRead = reassignOver(queue, async (plan) => {
      await db.prisma.plan.delete({ where: { id: plan.id } });
      return plan;
    });

    await expect(
      deletedOnceRead.reassign(await signedIn('bea'), id, { memberId: members.lucia ?? '' }),
    ).rejects.toMatchObject({ code: 'PLAN_NOT_FOUND' });
  });

  test("Given a planner's turn queued for Marco on the plan once it is Lucia's, when the queue reads it, then it names her as the plan's owner, which the run planner drops it for", async () => {
    const work = await marcosWork();
    await reassign.reassign(await signedIn('bea'), work.planId, { memberId: members.lucia ?? '' });
    const late = await db.prisma.run.create({
      data: {
        tenantId,
        memberId: members.marco ?? '',
        actorId: plannerId,
        slot: 1,
        planId: work.planId,
        trigger: 'manual',
      },
      select: { id: true },
    });

    const queued = (await runRows.queue.queued()).find((run) => run.id === late.id);

    expect(queued).toMatchObject({
      owner: { memberId: members.marco },
      planOwnerId: members.lucia,
    });
  });
});

describe('Whether a member may reassign the work they read, on a migrated PostgreSQL database', () => {
  test("Given Marco's work, when it is read, then Marco, the admin of Payments and an organization admin may reassign it; a colleague of Payments and a member of Checkout may not", async () => {
    const tenancy = tenancyOver(db.prisma, db.transactions);
    const marco = members.marco ?? '';
    const viewers = [
      await signedIn('marco'),
      await signedIn('bea'),
      developerMember,
      await signedIn('carlo'),
      await signedIn('sara'),
    ];

    const reassignable = await Promise.all(
      viewers.map(async (viewer) => (await tenancy.members.reassignableOwners(viewer, [marco]))[0]),
    );

    expect(reassignable).toEqual([true, true, true, false, false]);
  });
});
