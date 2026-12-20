import { SessionStopsService } from '../../src/work/stops/session-stops.service';
import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { ResolverTicketsUtils } from '../../src/work/tickets/utils/resolver-tickets.utils';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { FollowUpRulesUtils } from '../../src/follow-up/utils/follow-up-rules.utils';
import { FollowUpService } from '../../src/follow-up/follow-up.service';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import { BuilderService } from '../../src/builder/builder.service';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import type { ProjectTicketsService } from '../../src/builder/project-tickets/project-tickets.service';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { StepSessionUtils } from '../../src/builder/utils/step-session.utils';
import { RunQueriesService } from '../../src/runs/views/run-queries.service';
import type { BuilderStep, BuilderTicketView } from '../../src/builder/builder.types';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import type { DomainEventsService } from '../../src/domain-events/domain-events.service';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import type { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import type { ImportTicketInput } from '../../src/plans/plans.interface';
import type { PlansService } from '../../src/plans/plans.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ResolversNeedEnabledProject } from '../../src/projects/projects.errors';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import {
  createProject,
  migratedDatabase,
  type TestDatabase,
  developer,
  developerMember,
  signedInAs,
  addMember,
  developerOwns,
  tenancyOver,
} from './database';
import type { OwnerRef, TenantRef } from '../../src/tenancy/tenancy.interface';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { TicketsService } from '../../src/work/tickets/tickets.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { ClosureRulesUtils } from '../../src/work/tickets/utils/closure-rules.utils';
import { TicketOwnershipUtils } from '../../src/work/tickets/utils/ticket-ownership.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import type { TicketRef } from '../../src/work/work.interface';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { PullRequestSyncService } from '../../src/work/pull-request-sync/pull-request-sync.service';
import { VendorFailureUtils } from '../../src/connectors/utils/vendor-failure.utils';
import { PullRequestMatchUtils } from '../../src/work/pull-request-sync/utils/pull-request-match.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import type { FollowUpTicket } from '../../src/runs/queue/queue.interface';

// `BuilderService.start` over the real Builder repository on a migrated PostgreSQL database, with
// Planning's edges as stand-ins that write real plan rows: a start with a plan or without; Cancel
// until the merge — its sessions stopped, its Delivery ticket cancelled, refused once merged
// (`BUILDER_TICKET_MERGED`), on a code host that does not answer (`PULL_REQUEST_NOT_CHECKED`),
// twice at once —; a colleague's work changed by its owner only (D50); and Read the comments: a
// ticket whose pull request is open, with no red build and no session, resumed by its owner as a
// `manual` follow-up, and refused `TICKET_SESSION_ACTIVE` once one is queued.
let db: TestDatabase;
let projectId: string;
const flow = new BuilderFlowUtils(new OptionalUtils());

// The two ways the implementation of a plan is requested (PlanImplementationService).
type ImplementationWay = 'request' | 'requestAtStart';

// What Planning was asked: the plans imported, whether each queued a planner turn, and the
// implementations requested, each by the way it was asked — as Implement does, or as the member's own
// Start. The plans are real rows, so that the Builder ticket binds to them.
const planningOf = (refusal: Error | null = null) => {
  const asked = {
    turns: [] as string[],
    implemented: [] as string[],
    implementedAs: [] as ImplementationWay[],
    deleted: [] as string[],
  };
  const implement = (way: ImplementationWay, planId: string) => {
    asked.implemented.push(planId);
    asked.implementedAs.push(way);
    return refusal ? Promise.reject(refusal) : Promise.resolve();
  };
  const createPlan = async ({ key }: ImportTicketInput) =>
    (
      await db.prisma.plan.create({
        data: {
          tenantId: developerOwns.tenantId,
          ownerId: developerOwns.ownerId,
          title: key,
          status: 'published',
          projects: { create: { projectId } },
        },
        select: { id: true },
      })
    ).id;
  const plans = {
    importTicket: async (input: ImportTicketInput) => {
      const id = await createPlan(input);
      asked.turns.push(id);
      return id;
    },
    importTicketWithoutRevision: createPlan,
    delete: async (tenant: TenantRef, id: string) => {
      asked.deleted.push(id);
      await db.prisma.plan.delete({ where: { id, tenantId: tenant.tenantId } });
    },
    // As PlansService.discard: one already gone is no refusal.
    discard: async (tenant: TenantRef, id: string) => {
      asked.deleted.push(id);
      await db.prisma.plan.deleteMany({ where: { id, tenantId: tenant.tenantId } });
    },
  } as unknown as PlansService;
  const implementation = {
    request: (_tenant: TenantRef, planId: string) => implement('request', planId),
    requestAtStart: (_tenant: TenantRef, planId: string) => implement('requestAtStart', planId),
  } as unknown as PlanImplementationService;
  return { asked, plans, implementation };
};

const humanActionsOf = () =>
  new PrismaHumanActionRepository(
    db.prisma,
    new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
    new PaginationUtils(),
    db.transactions,
    new PrismaErrorsUtils(),
    new OptionalUtils(),
    db.writer,
  );

const ticketMapper = new TicketMapper(
  new TicketSessionsUtils(),
  new BuildStateUtils(),
  new PlannedTicketUtils(new TicketBranchUtils()),
  new CodeHostsService([], new RepositoryUrlUtils()),
  new OwnerUtils(),
  new OptionalUtils(),
);

// Delivery over its real repositories: the resolvers' tickets, the ones followed on the code host, and
// their human actions.
const ticketRowsOf = () =>
  new PrismaTicketRepository(
    db.prisma,
    ticketMapper,
    new PaginationUtils(),
    new PrismaErrorsUtils(),
    db.writer,
    new TicketEventsUtils(),
    new TicketWaitingUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
const followedOf = () =>
  new PrismaFollowedTicketRepository(db.prisma, ticketMapper, db.writer, new TicketWaitingUtils());
const deliveryOf = () =>
  new TicketsService(
    ticketRowsOf(),
    followedOf(),
    humanActionsOf(),
    ticketMapper,
    new CodeHostsService([], new RepositoryUrlUtils()),
    new ClosureRulesUtils(),
    new PlannedTicketUtils(new TicketBranchUtils()),
    new TicketOwnershipUtils(),
    new OwnershipUtils(),
    new ResolverTicketsUtils(),
  );

// The runs' repositories over the migrated database: the sessions the queue cancels, and those a
// Step's view waits on (D219).
const runsOf = () =>
  runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: new PrismaTransactions(
      db.prisma,
      new PrismaErrorsUtils(),
      new TransactionPauseUtils(),
    ),
  });

// The queue's cancellation over the real runs: each active session the repository finds for the
// ticket ends cancelled, as RunQueueService.cancel ends one that is not running on this process.
const queueOf = () => {
  const runs = runsOf();
  return {
    cancelTicketRuns: async (owner: OwnerRef, ref: TicketRef) => {
      for (const id of await runs.queue.activeIdsOfTicket(owner, ref)) {
        await runs.lifecycle.cancel(owner, id, 'Cancelled', new Date());
      }
    },
  } as unknown as RunQueueService;
};

// The sync of the pull requests over Delivery's real tickets, and a code host on which the pull
// requests named are merged and every other one is open — or which does not answer.
const pullRequestsOf = (merged: readonly number[], unreachable: boolean) =>
  new PullRequestSyncService(
    followedOf(),
    new HumanActionsService(humanActionsOf(), new OwnershipUtils()),
    new CodeHostsService(
      [
        {
          connectorKey: 'bitbucket',
          listOpenPullRequests: () => Promise.resolve([]),
          getPullRequest: (_owner: TenantRef, { id }: { id: number }) =>
            unreachable
              ? Promise.reject(new BitbucketError('Bitbucket API not reachable'))
              : Promise.resolve({ id, state: merged.includes(id) ? 'merged' : 'open' }),
        } as unknown as CodeHost,
      ],
      new RepositoryUrlUtils(),
    ),
    new VendorFailureUtils(new ErrorUtils()),
    new PullRequestMatchUtils(new OptionalUtils()),
    db.transactions,
  );

const builderOver = (
  refusal: Error | null = null,
  merged: readonly number[] = [],
  unreachable = false,
) => {
  const { asked, plans, implementation } = planningOf(refusal);
  const runs = runsOf();
  const repository = new PrismaBuilderTicketRepository(
    db.prisma,
    new BuilderTicketMapper(
      new JsonUtils(),
      new BuilderTimelineUtils(),
      new TicketSessionsUtils(),
      new OwnerUtils(),
    ),
    flow,
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    db.writer,
    new PeriodSqlUtils(),
  );
  const service = new BuilderService(
    repository,
    new BuilderTicketMapper(
      new JsonUtils(),
      new BuilderTimelineUtils(),
      new TicketSessionsUtils(),
      new OwnerUtils(),
    ),
    flow,
    {
      admit: () =>
        Promise.resolve({
          project: { id: projectId },
          ticket: { summary: 'Show the fee', parentKey: null },
        }),
    } as unknown as ProjectTicketsService,
    plans,
    implementation,
    { timelineOf: () => Promise.resolve([]) } as unknown as DomainEventsService,
    deliveryOf(),
    new TicketQueriesService(ticketRowsOf(), followedOf()),
    new HumanActionsService(humanActionsOf(), new OwnershipUtils()),
    queueOf(),
    pullRequestsOf(merged, unreachable),
    new OwnershipUtils(),
    new ErrorUtils(),
    tenancyOver(db.prisma).members,
    new RunQueriesService(runs.planWork, runs.views),
    new StepSessionUtils(),
  );
  return { asked, repository, service };
};

// A Builder ticket's view as far as its Steps: each one's name and state.
interface StepsView {
  steps: { step: string; state: string }[];
}

const stepsOf = (view: StepsView) =>
  Object.fromEntries(view.steps.map(({ step, state }) => [step, state]));

beforeAll(async () => {
  db = await migratedDatabase();
  projectId = (await createProject(db.prisma, 'builder-start')).id;
}, 60_000);

afterAll(() => db.close());

describe('Start, with a plan or without, on a migrated PostgreSQL database', () => {
  test('Given a body without withPlan, when the ticket starts, then a planner turn is queued, the plan runs, and no implementation is requested', async () => {
    const { asked, service } = builderOver();

    const view = await service.start({ key: 'PAY-201', projectId }, developerMember);

    expect(asked.turns).toHaveLength(1);
    expect(asked.implemented).toEqual([]);
    expect(stepsOf(view)).toMatchObject({
      plan: 'running',
      publish: 'pending',
      resolve: 'pending',
    });
    expect(view.currentStep).toBe('plan');
  });

  test('Given withPlan false, when the ticket starts, then no planner turn is queued, plan and publish are skipped, and the implementation of its plan is requested as the member’s Start', async () => {
    const { asked, service } = builderOver();

    const view = await service.start(
      { key: 'PAY-202', projectId, withPlan: false },
      developerMember,
    );

    expect(asked.turns).toEqual([]);
    expect(asked.implemented).toEqual([view.planId]);
    // Asked as the member's own Start, so that its resolver session is queued manual.
    expect(asked.implementedAs).toEqual(['requestAtStart']);
    expect(stepsOf(view)).toMatchObject({
      plan: 'skipped',
      publish: 'skipped',
      resolve: 'pending',
    });
    expect(view.currentStep).toBe('resolve');
  });

  test('Given a ticket started without a plan, when its implementation is requested and the resolver’s session starts, then plan and publish stay skipped', async () => {
    const { repository, service } = builderOver();
    const { id } = await service.start(
      { key: 'PAY-203', projectId, withPlan: false },
      developerMember,
    );
    const at = new Date('2026-10-05T10:00:00Z');
    const read = async () => (await repository.findById(developer, id)) ?? raiseMissing(id);

    await repository.apply({
      ticket: await read(),
      reaction: flow.onImplementationRequested(await read(), { ticketChanged: false }),
      at,
    });
    const started = await read();
    await repository.apply({
      ticket: started,
      reaction: flow.onRunStarted(started, {
        runId: 'r-1',
        actorType: 'resolver',
        status: 'running',
        projectId,
        planId: null,
        planTicketId: 'pt-1',
        followUpTicketId: null,
        error: null,
      }),
      at,
    });

    expect(stepsOf(await read())).toMatchObject({
      plan: 'skipped',
      publish: 'skipped',
      resolve: 'running',
    });
  });

  test('Given an implementation request refused, when a ticket starts without a plan, then the refusal answers, and the Builder ticket and its plan are removed again', async () => {
    const { asked, service } = builderOver(new ResolversNeedEnabledProject('builder-start'));

    await expect(
      service.start({ key: 'PAY-204', projectId, withPlan: false }, developerMember),
    ).rejects.toMatchObject({ code: 'RESOLVERS_NEED_ENABLED_PROJECT' });

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-204' } })).toBe(0);
    expect(asked.deleted).toHaveLength(1);
    expect(await db.prisma.plan.count({ where: { title: 'PAY-204' } })).toBe(0);
  });

  test('Given a bug the triage filed and asked to groom, when it starts from its row, then that human action is done, and those of the other agents on it stay open', async () => {
    const asked = (actorType: 'triage' | 'resolver', message: string) =>
      db.prisma.humanAction.create({
        data: {
          tenantId: developer.tenantId,
          memberId: developer.memberId,
          projectId,
          actorType,
          slot: 1,
          ticketKey: 'PAY-209',
          message,
        },
        select: { id: true },
      });
    const groom = await asked('triage', 'Groom "Fee missing", then start it from the Builder');
    const other = await asked('resolver', 'reply to the reviewer');
    const { service } = builderOver();

    await service.start({ key: 'PAY-209', projectId }, developerMember);

    const done = async ({ id }: { id: string }) =>
      (await db.prisma.humanAction.findUniqueOrThrow({ where: { id }, select: { done: true } }))
        .done;
    expect(await done(groom)).toBe(true);
    expect(await done(other)).toBe(false);
  });
});

let nextSlot = 1;

// A session made active on a slot of its own: running or queued, following up a ticket or not.
interface ActiveRunFields {
  status: 'running' | 'queued';
  followUpTicketId?: string;
}

// A resolver's work on a ticket: its Delivery ticket with an open pull request, a review session on
// it, a queued resumption linked to it, the resolver's human action, and a session on another key —
// the member's own, or another member's.
const resolverWorkOn = async (key: string, owner: OwnerRef = developer) => {
  const actorId =
    (await db.prisma.actor.findFirst({ where: { type: 'resolver' }, select: { id: true } }))?.id ??
    (
      await db.prisma.actor.create({
        data: { type: 'resolver', name: 'Resolver', description: '' },
        select: { id: true },
      })
    ).id;
  const delivery = await db.prisma.ticket.create({
    data: {
      tenantId: owner.tenantId,
      ownerId: owner.memberId,
      projectId,
      key,
      slot: 1,
      status: 'pr_open',
      branch: `fix/${key}`,
    },
    select: { id: true, claimedAt: true, status: true },
  });
  // One active run per slot (runs_one_active_per_slot_key): each session on a slot of its own,
  // across the tests too, since the session on another key stays active.
  const run = (data: ActiveRunFields) =>
    db.prisma.run.create({
      data: {
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        actorId,
        projectId,
        slot: nextSlot++,
        trigger: 'manual',
        status: data.status,
        followUpTicketId: data.followUpTicketId,
      },
      select: { id: true },
    });
  const review = await run({ status: 'running', followUpTicketId: delivery.id });
  const resumption = await run({ status: 'queued' });
  await db.prisma.runTicket.create({ data: { runId: resumption.id, ticketId: delivery.id } });
  const other = await run({ status: 'queued' });
  const action = await db.prisma.humanAction.create({
    data: {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: key,
      message: 'x',
    },
    select: { id: true },
  });
  return { delivery, review, resumption, other, action };
};

const statusOfRun = async ({ id }: { id: string }) =>
  (await db.prisma.run.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;

describe('Cancel, until the merge, on a migrated PostgreSQL database', () => {
  test('Given a ticket whose pull request is open, with a review running and a resumption queued, when it is cancelled, then it leaves the Builder with its plan, its sessions are cancelled, its Delivery ticket is released as cancelled with its branch, and its resolver’s human action is done', async () => {
    const { asked, service } = builderOver();
    const view = await service.start(
      { key: 'PAY-301', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-301');

    await service.cancel(developer, view.id);

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-301' } })).toBe(0);
    expect(asked.deleted).toEqual([view.planId]);
    expect(await statusOfRun(work.review)).toBe('cancelled');
    expect(await statusOfRun(work.resumption)).toBe('cancelled');
    expect(await statusOfRun(work.other)).toBe('queued');
    expect(
      await db.prisma.ticket.findUniqueOrThrow({
        where: { id: work.delivery.id },
        select: { status: true, branch: true },
      }),
    ).toEqual({ status: 'cancelled', branch: 'fix/PAY-301' });
    expect(
      (await db.outbox.bySubject(developer, 'PAY-301', 100)).map(({ event }) => event?.payload),
    ).toContainEqual({ ticketId: work.delivery.id, projectId, status: 'cancelled' });
    expect(
      (
        await db.prisma.humanAction.findUniqueOrThrow({
          where: { id: work.action.id },
          select: { done: true },
        })
      ).done,
    ).toBe(true);
  });

  test('Given a ticket cancelled, when it starts again, then the resolver of the new start claims its Delivery ticket again; a session of no Builder start, or of the start before, is told TICKET_CANCELLED, on any slot', async () => {
    const { service } = builderOver();
    const first = await service.start(
      { key: 'PAY-302', projectId, withPlan: false },
      developerMember,
    );
    const firstStartedAt = (
      await db.prisma.builderTicket.findUniqueOrThrow({
        where: { id: first.id },
        select: { createdAt: true },
      })
    ).createdAt;
    await resolverWorkOn('PAY-302');
    await service.cancel(developer, first.id);
    const runId = (await db.prisma.run.findFirstOrThrow({ select: { id: true } })).id;
    const claimFor = (slot: number, builderStartedAt: Date | null) =>
      deliveryOf().claim({
        projectId,
        key: 'PAY-302',
        slot,
        runId,
        startedFor: {
          key: 'PAY-302',
          summary: 'Show the fee',
          type: 'story',
          branch: null,
          builderStartedAt,
        },
        owner: developer,
        tracker: null,
      });

    for (const [slot, startedAt] of [
      [2, null],
      [1, null],
      [2, firstStartedAt],
    ] as const) {
      await expect(claimFor(slot, startedAt)).rejects.toMatchObject({ code: 'TICKET_CANCELLED' });
    }

    const again = await service.start(
      { key: 'PAY-302', projectId, withPlan: false },
      developerMember,
    );
    const againStartedAt = (
      await db.prisma.builderTicket.findUniqueOrThrow({
        where: { id: again.id },
        select: { createdAt: true },
      })
    ).createdAt;

    // Its branch is the one the new start's session was given, written by the claim (D136).
    expect(await claimFor(2, againStartedAt)).toMatchObject({
      claimed: true,
      ticket: { status: 'in_progress', slot: 2, branch: 'feat/PAY-302' },
    });
  });

  test('Given a ticket no resolver claimed yet, or a declined one, when it is cancelled, then it leaves the Builder with its plan', async () => {
    const { asked, service } = builderOver();
    const fresh = await service.start({ key: 'PAY-303', projectId }, developerMember);
    const declined = await service.start({ key: 'PAY-304', projectId }, developerMember);
    await db.prisma.builderTicket.update({
      where: { id: declined.id },
      data: { status: 'declined' },
    });

    await service.cancel(developer, fresh.id);
    await service.cancel(developer, declined.id);

    expect(
      await db.prisma.builderTicket.count({ where: { key: { in: ['PAY-303', 'PAY-304'] } } }),
    ).toBe(0);
    expect(asked.deleted).toEqual([fresh.planId, declined.planId]);
  });

  test('Given a session that follows up another ticket and touched this one, when this one is cancelled, then that session goes on', async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-306', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-306');
    const otherTicket = await db.prisma.ticket.create({
      data: {
        tenantId: developerOwns.tenantId,
        ownerId: developerOwns.ownerId,
        projectId,
        key: 'PAY-307',
        slot: 1,
        status: 'pr_open',
      },
      select: { id: true },
    });
    const elsewhere = await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        actorId: (await db.prisma.actor.findFirstOrThrow({ where: { type: 'resolver' } })).id,
        projectId,
        slot: nextSlot++,
        trigger: 'manual',
        status: 'running',
        followUpTicketId: otherTicket.id,
      },
      select: { id: true },
    });
    // A resolver reads every pull request of its slot: its session got linked to this ticket too.
    await db.prisma.runTicket.create({ data: { runId: elsewhere.id, ticketId: work.delivery.id } });

    await service.cancel(developer, view.id);

    expect(await statusOfRun(elsewhere)).toBe('running');
    expect(await statusOfRun(work.resumption)).toBe('cancelled');
  });

  test('Given a cancelled ticket, when a sync of its pull request (its status, its head commit) or its resolver writes it afterwards, then it stays cancelled and nothing is announced; the resolver is told TICKET_CANCELLED', async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-308', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-308');
    await service.cancel(developer, view.id);
    const announced = async () => (await db.outbox.bySubject(developer, 'PAY-308', 100)).length;
    const before = await announced();

    // as a sync that read it before the cancel
    await followedOf().recordPullRequest(developer, work.delivery, {
      pullRequestId: 42,
      status: 'merged',
    });
    await followedOf().setHeadCommit(developer, {
      id: work.delivery.id,
      claimedAt: work.delivery.claimedAt,
      commit: 'abc123',
    });
    await expect(
      deliveryOf().updateOwn({
        projectId,
        key: 'PAY-308',
        slot: 1,
        runId: work.review.id,
        owner: developer,
        patch: { status: 'pr_open' },
      }),
    ).rejects.toMatchObject({ code: 'TICKET_CANCELLED' });

    expect(
      await db.prisma.ticket.findUniqueOrThrow({
        where: { id: work.delivery.id },
        select: { status: true, pullRequestId: true, headCommit: true },
      }),
    ).toEqual({ status: 'cancelled', pullRequestId: null, headCommit: null });
    expect(await announced()).toBe(before);
  });

  test('Given a ticket whose pull request was declined, when it is cancelled, then its Delivery ticket is cancelled too, which no session of it reopens', async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-312', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-312');
    await db.prisma.ticket.update({
      where: { id: work.delivery.id },
      data: { status: 'declined' },
    });

    await service.cancel(developer, view.id);

    expect(
      (
        await db.prisma.ticket.findUniqueOrThrow({
          where: { id: work.delivery.id },
          select: { status: true },
        })
      ).status,
    ).toBe('cancelled');
  });

  test('Given a ticket cancelled twice at once (a double click), when the second arrives, then it is not found, never "merged"', async () => {
    const { service } = builderOver();
    const view = await service.start({ key: 'PAY-309', projectId }, developerMember);

    const outcomes = await Promise.allSettled([
      service.cancel(developer, view.id),
      service.cancel(developer, view.id),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.find((outcome) => outcome.status === 'rejected')).toMatchObject({
      reason: { code: 'BUILDER_TICKET_NOT_FOUND' },
    });
  });

  test('Given a merged ticket, when it is cancelled, then it is refused BUILDER_TICKET_MERGED, and it stays with its plan and its Delivery ticket', async () => {
    const { asked, service } = builderOver();
    const view = await service.start(
      { key: 'PAY-305', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-305');
    await db.prisma.builderTicket.update({ where: { id: view.id }, data: { status: 'done' } });

    await expect(service.cancel(developer, view.id)).rejects.toMatchObject({
      code: 'BUILDER_TICKET_MERGED',
    });

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-305' } })).toBe(1);
    expect(asked.deleted).toEqual([]);
    expect(await statusOfRun(work.review)).toBe('running');
  });

  test('Given the plan of a Builder ticket, when its row is deleted alone, then PostgreSQL refuses it: the plan goes only with its Builder ticket, by its cancel', async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-315', projectId, withPlan: false },
      developerMember,
    );

    await expect(db.prisma.plan.delete({ where: { id: view.planId ?? '' } })).rejects.toThrow();

    expect(await db.prisma.plan.count({ where: { id: view.planId ?? '' } })).toBe(1);
  });

  test("Given another member's Builder ticket, when they cancel it, then it is refused BUILDER_TICKET_NOT_YOURS before anything is read, and it stays with its plan and its sessions (D50)", async () => {
    const { asked, service } = builderOver();
    const view = await service.start(
      { key: 'PAY-313', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-313');
    const teammate = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'cancel-teammate'),
    };

    await expect(service.cancel(teammate, view.id)).rejects.toMatchObject({
      code: 'BUILDER_TICKET_NOT_YOURS',
    });

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-313' } })).toBe(1);
    expect(asked.deleted).toEqual([]);
    expect(await statusOfRun(work.review)).toBe('running');
  });

  test('Given a code host that does not answer, when a ticket with a pull request is cancelled, then it is refused PULL_REQUEST_NOT_CHECKED, and it stays with its plan and its Delivery ticket', async () => {
    const { asked, service } = builderOver(null, [], true);
    const view = await service.start(
      { key: 'PAY-314', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-314');
    await db.prisma.ticket.update({ where: { id: work.delivery.id }, data: { pullRequestId: 43 } });
    await db.prisma.project.update({
      where: { id: projectId },
      data: { codeHost: 'bitbucket', codeHostRepo: 'acme/pay' },
    });

    try {
      await expect(service.cancel(developer, view.id)).rejects.toMatchObject({
        code: 'PULL_REQUEST_NOT_CHECKED',
      });
    } finally {
      await db.prisma.project.update({
        where: { id: projectId },
        data: { codeHost: null, codeHostRepo: null },
      });
    }

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-314' } })).toBe(1);
    expect(asked.deleted).toEqual([]);
    expect(
      (
        await db.prisma.ticket.findUniqueOrThrow({
          where: { id: work.delivery.id },
          select: { status: true },
        })
      ).status,
    ).toBe('pr_open');
  });

  test('Given a key merged before, outside the Builder, then started in it, when it is cancelled before a resolver claims it again, then it leaves the Builder: that merge is not its own', async () => {
    const { asked, service } = builderOver();
    await db.prisma.ticket.create({
      data: {
        tenantId: developerOwns.tenantId,
        ownerId: developerOwns.ownerId,
        projectId,
        key: 'PAY-311',
        slot: 1,
        status: 'merged',
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    });
    const view = await service.start(
      { key: 'PAY-311', projectId, withPlan: false },
      developerMember,
    );

    await service.cancel(developer, view.id);

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-311' } })).toBe(0);
    expect(asked.deleted).toEqual([view.planId]);
  });

  test('Given a pull request merged on the code host that the sync has not seen yet, when its ticket is cancelled, then the pull request is read first: the cancel is refused BUILDER_TICKET_MERGED, and the Delivery ticket is merged, never cancelled', async () => {
    const { asked, service } = builderOver(null, [42]);
    const view = await service.start(
      { key: 'PAY-310', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-310');
    await db.prisma.ticket.update({ where: { id: work.delivery.id }, data: { pullRequestId: 42 } });
    await db.prisma.project.update({
      where: { id: projectId },
      data: { codeHost: 'bitbucket', codeHostRepo: 'acme/pay' },
    });

    try {
      await expect(service.cancel(developer, view.id)).rejects.toMatchObject({
        code: 'BUILDER_TICKET_MERGED',
      });
    } finally {
      await db.prisma.project.update({
        where: { id: projectId },
        data: { codeHost: null, codeHostRepo: null },
      });
    }

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-310' } })).toBe(1);
    expect(asked.deleted).toEqual([]);
    expect(
      (
        await db.prisma.ticket.findUniqueOrThrow({
          where: { id: work.delivery.id },
          select: { status: true },
        })
      ).status,
    ).toBe('merged');
    expect(await statusOfRun(work.review)).toBe('running');
  });

  test.each([
    { key: 'PAY-320', status: 'needs_human' },
    { key: 'PAY-321', status: 'in_progress' },
  ] as const)(
    'Given a ticket $status whose pull request was merged on the code host, when it is cancelled, then its pull request is read all the same: the cancel is refused BUILDER_TICKET_MERGED, its Delivery ticket is merged and the questions it waited on are done (D63)',
    async ({ key, status }) => {
      const { asked, service } = builderOver(null, [44]);
      const view = await service.start({ key, projectId, withPlan: false }, developerMember);
      const work = await resolverWorkOn(key);
      await db.prisma.ticket.update({
        where: { id: work.delivery.id },
        data: { pullRequestId: 44, status },
      });
      await db.prisma.humanAction.update({
        where: { id: work.action.id },
        data: { tried: 'Read the ticket' },
      });
      await db.prisma.project.update({
        where: { id: projectId },
        data: { codeHost: 'bitbucket', codeHostRepo: 'acme/pay' },
      });

      try {
        await expect(service.cancel(developer, view.id)).rejects.toMatchObject({
          code: 'BUILDER_TICKET_MERGED',
        });
      } finally {
        await db.prisma.project.update({
          where: { id: projectId },
          data: { codeHost: null, codeHostRepo: null },
        });
      }

      expect(await db.prisma.builderTicket.count({ where: { key } })).toBe(1);
      expect(asked.deleted).toEqual([]);
      expect(
        (
          await db.prisma.ticket.findUniqueOrThrow({
            where: { id: work.delivery.id },
            select: { status: true },
          })
        ).status,
      ).toBe('merged');
      expect(
        (
          await db.prisma.humanAction.findUniqueOrThrow({
            where: { id: work.action.id },
            select: { done: true },
          })
        ).done,
      ).toBe(true);
    },
  );

  test('Given a merge whose questions cannot be ticked, when the sync writes it, then neither is written — the ticket still waits, so that the next read finds it —, and once they can be, both are (D210)', async () => {
    // given
    const { service } = builderOver(null, [45]);
    const view = await service.start(
      { key: 'PAY-322', projectId, withPlan: false },
      developerMember,
    );
    const work = await resolverWorkOn('PAY-322');
    await db.prisma.ticket.update({
      where: { id: work.delivery.id },
      data: { pullRequestId: 45, status: 'needs_human' },
    });
    await db.prisma.humanAction.update({
      where: { id: work.action.id },
      data: { tried: 'Read the ticket' },
    });
    await db.prisma.project.update({
      where: { id: projectId },
      data: { codeHost: 'bitbucket', codeHostRepo: 'acme/pay' },
    });
    const statusNow = async () =>
      (
        await db.prisma.ticket.findUniqueOrThrow({
          where: { id: work.delivery.id },
          select: { status: true },
        })
      ).status;
    const ticking = vi
      .spyOn(PrismaHumanActionRepository.prototype, 'closeOpenStops')
      .mockRejectedValueOnce(new Error('Connection terminated'));

    try {
      // when, then: the write of the questions fails, and the merge is not written either
      await expect(service.cancel(developer, view.id)).rejects.toMatchObject({
        code: 'PULL_REQUEST_NOT_CHECKED',
      });
      expect(await statusNow()).toBe('needs_human');

      // when, then: read again, both are written
      await expect(service.cancel(developer, view.id)).rejects.toMatchObject({
        code: 'BUILDER_TICKET_MERGED',
      });
      expect(ticking).toHaveBeenCalledTimes(2);
      expect(await statusNow()).toBe('merged');
      expect(
        (
          await db.prisma.humanAction.findUniqueOrThrow({
            where: { id: work.action.id },
            select: { done: true },
          })
        ).done,
      ).toBe(true);
    } finally {
      ticking.mockRestore();
      await db.prisma.project.update({
        where: { id: projectId },
        data: { codeHost: null, codeHostRepo: null },
      });
    }
  });
});

describe("A colleague's work: only its owner changes it", () => {
  test("Given a member's Delivery ticket, when a colleague changes it, deletes it or resumes it, then each is refused TICKET_NOT_YOURS and it is left as it was; the owner changes it, and only they list it", async () => {
    const work = await resolverWorkOn('PAY-401');
    const colleague = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'ticket-colleague'),
    };
    const delivery = deliveryOf();
    const followUps = new FollowUpService(
      new TicketQueriesService(ticketRowsOf(), followedOf()),
      {} as RunQueueService,
      new FollowUpRulesUtils(new TicketSessionsUtils()),
      new OwnershipUtils(),
      // Not reached: this test resumes, it answers no question.
      {} as SessionStopsService,
    );

    await expect(
      delivery.updateByUser(colleague, work.delivery.id, { notes: 'taken' }),
    ).rejects.toMatchObject({ code: 'TICKET_NOT_YOURS' });
    await expect(delivery.delete(colleague, work.delivery.id)).rejects.toMatchObject({
      code: 'TICKET_NOT_YOURS',
    });
    await expect(followUps.resume(colleague, work.delivery.id)).rejects.toMatchObject({
      code: 'TICKET_NOT_YOURS',
    });
    await expect(delivery.delete(colleague, 'no-such-ticket')).rejects.toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });

    expect(
      await db.prisma.ticket.findUniqueOrThrow({
        where: { id: work.delivery.id },
        select: { notes: true },
      }),
    ).toEqual({ notes: null });
    expect((await delivery.list(colleague, {})).items).toEqual([]);
    expect((await delivery.list(developer, {})).items.map((ticket) => ticket.key)).toContain(
      'PAY-401',
    );
    expect(
      (await delivery.updateByUser(developer, work.delivery.id, { notes: 'mine' })).notes,
    ).toBe('mine');
  });

  test("Given a member's human action, when a colleague ticks it, then it is refused HUMAN_ACTION_NOT_YOURS and stays open, and one that does not exist is not found; the colleague neither lists nor counts it, and its owner ticks it", async () => {
    const work = await resolverWorkOn('PAY-402');
    const colleague = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'action-colleague'),
    };
    const humanActions = new HumanActionsService(humanActionsOf(), new OwnershipUtils());

    await expect(humanActions.setDone(colleague, work.action.id, true)).rejects.toMatchObject({
      code: 'HUMAN_ACTION_NOT_YOURS',
    });
    await expect(humanActions.setDone(colleague, 'no-such-action', true)).rejects.toMatchObject({
      code: 'HUMAN_ACTION_NOT_FOUND',
    });

    expect((await humanActions.list(colleague, {})).items).toEqual([]);
    expect(await humanActions.countOpen(colleague)).toBe(0);
    expect((await humanActions.list(developer, {})).items.map((action) => action.id)).toContain(
      work.action.id,
    );
    expect((await humanActions.setDone(developer, work.action.id, true)).done).toBe(true);
  });

  test("Given a member's Builder ticket, when a colleague marks its QA done, then it is refused BUILDER_TICKET_NOT_YOURS before its QA is read; the Builder names its owner to everyone", async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-403', projectId, withPlan: false },
      developerMember,
    );
    const colleague = signedInAs({
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'qa-colleague'),
    });

    await expect(service.qaDone(colleague, view.id)).rejects.toMatchObject({
      code: 'BUILDER_TICKET_NOT_YOURS',
    });

    const listed = (await service.list(colleague, { status: 'active' })).find(
      (ticket) => ticket.key === 'PAY-403',
    );
    expect(listed?.owner).toEqual({ id: developer.memberId, name: expect.any(String) as string });
    expect(listed?.owner.name).not.toBe('');
    expect((await service.get(colleague, view.id)).owner.id).toBe(developer.memberId);
  });

  test("Given a colleague's resolver holding a Delivery ticket open, when a member starts its key from the Builder, then it is refused TICKET_HELD_BY_ANOTHER and nothing is written; once it is closed, it starts", async () => {
    const { service } = builderOver();
    const colleague = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'start-colleague'),
    };
    const work = await resolverWorkOn('PAY-404', colleague);

    await expect(
      service.start({ key: 'PAY-404', projectId, withPlan: false }, developerMember),
    ).rejects.toMatchObject({ code: 'TICKET_HELD_BY_ANOTHER' });
    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-404' } })).toBe(0);

    await db.prisma.ticket.update({ where: { id: work.delivery.id }, data: { status: 'merged' } });
    const view = await service.start(
      { key: 'PAY-404', projectId, withPlan: false },
      developerMember,
    );
    expect(view.key).toBe('PAY-404');
  });

  test("Given a member's Builder ticket whose key a colleague's resolver claimed meanwhile, when the member cancels it, then it leaves the Builder, and the colleague's Delivery ticket, sessions and human action stay theirs, untouched (D68)", async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-405', projectId, withPlan: false },
      developerMember,
    );
    const colleague = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'cancel-colleague'),
    };
    const work = await resolverWorkOn('PAY-405', colleague);

    await service.cancel(developer, view.id);

    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-405' } })).toBe(0);
    expect(
      (
        await db.prisma.ticket.findUniqueOrThrow({
          where: { id: work.delivery.id },
          select: { status: true },
        })
      ).status,
    ).toBe('pr_open');
    expect(await statusOfRun(work.review)).toBe('running');
    expect(await statusOfRun(work.resumption)).toBe('queued');
    expect(
      (
        await db.prisma.humanAction.findUniqueOrThrow({
          where: { id: work.action.id },
          select: { done: true },
        })
      ).done,
    ).toBe(false);
  });
});

const raiseMissing = (id: string): never => {
  throw new Error(`Builder ticket ${id} is missing`);
};

describe('Read the comments: Resume on an open pull request', () => {
  test('Given a ticket whose pull request is open, with no red build and no session, when its owner resumes it, then a session of it is queued, manual; with a session on it, it is offered nothing and refused TICKET_SESSION_ACTIVE', async () => {
    const delivery = deliveryOf();
    const asked: { ticketId: string; trigger: string }[] = [];
    const followUps = new FollowUpService(
      new TicketQueriesService(ticketRowsOf(), followedOf()),
      {
        enqueueFollowUp: ({ id }: FollowUpTicket, trigger: string) => {
          asked.push({ ticketId: id, trigger });
          return Promise.resolve({ id: 'run-read-the-comments' });
        },
      } as unknown as RunQueueService,
      new FollowUpRulesUtils(new TicketSessionsUtils()),
      new OwnershipUtils(),
      // Not reached: this test resumes, it answers no question.
      {} as SessionStopsService,
    );
    const ticket = await db.prisma.ticket.create({
      data: {
        tenantId: developerOwns.tenantId,
        ownerId: developerOwns.ownerId,
        projectId,
        key: 'PAY-410',
        slot: 1,
        status: 'pr_open',
      },
      select: { id: true },
    });
    const viewOf = async () =>
      (await delivery.list(developer, {})).items.find((item) => item.key === 'PAY-410');
    await db.prisma.project.update({ where: { id: projectId }, data: { enabled: true } });

    try {
      expect((await viewOf())?.resumeAs).toBe('review');

      expect(await followUps.resume(developer, ticket.id)).toEqual({
        runId: 'run-read-the-comments',
      });
      expect(asked).toEqual([{ ticketId: ticket.id, trigger: 'manual' }]);

      const actorId = (
        await db.prisma.actor.findFirstOrThrow({
          where: { type: 'resolver' },
          select: { id: true },
        })
      ).id;
      await db.prisma.run.create({
        data: {
          tenantId: developer.tenantId,
          memberId: developer.memberId,
          actorId,
          projectId,
          slot: 1,
          trigger: 'manual',
          followUpTicketId: ticket.id,
        },
      });
      expect((await viewOf())?.resumeAs).toBeNull();
      await expect(followUps.resume(developer, ticket.id)).rejects.toMatchObject({
        code: 'TICKET_SESSION_ACTIVE',
      });
      expect(asked).toHaveLength(1);
    } finally {
      await db.prisma.project.update({ where: { id: projectId }, data: { enabled: false } });
    }
  });
});

// A session of an actor, on a slot of its own, on a plan or following a ticket up (D219).
interface StepSessionFields {
  actorType: 'planner' | 'resolver';
  status: 'queued' | 'running';
  blockedReason: string | null;
  planId: string | null;
  followUpTicketId: string | null;
}

const sessionOf = async (fields: StepSessionFields) => {
  const actorId =
    (
      await db.prisma.actor.findFirst({
        where: { type: fields.actorType },
        select: { id: true },
      })
    )?.id ??
    (
      await db.prisma.actor.create({
        data: { type: fields.actorType, name: fields.actorType, description: '' },
        select: { id: true },
      })
    ).id;
  return db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      actorId,
      projectId,
      slot: nextSlot++,
      trigger: 'manual',
      status: fields.status,
      blockedReason: fields.blockedReason,
      planId: fields.planId,
      followUpTicketId: fields.followUpTicketId,
    },
    select: { id: true },
  });
};

// A Step's state and why it waits, as its view says them.
const shownOf = (view: Pick<BuilderTicketView, 'steps'>, step: BuilderStep) =>
  view.steps
    .filter((candidate) => candidate.step === step)
    .map(({ state, blockedReason }) => ({ state, blockedReason }));

describe('A Step says queued until its session starts (D219), on a migrated PostgreSQL database', () => {
  test('Given a ticket started with a plan, when its planner turn waits for the machine, then its plan Step says queued with that reason; once the turn runs, it says running again', async () => {
    const { service } = builderOver();
    const view = await service.start({ key: 'PAY-501', projectId }, developerMember);
    const turn = await sessionOf({
      actorType: 'planner',
      status: 'queued',
      blockedReason: 'Your machine is offline: open Tillerly Desktop on it',
      planId: view.planId,
      followUpTicketId: null,
    });

    expect(shownOf(await service.get(developerMember, view.id), 'plan')).toEqual([
      { state: 'queued', blockedReason: 'Your machine is offline: open Tillerly Desktop on it' },
    ]);
    expect(
      (await service.list(developerMember, { status: 'active' })).find(
        (ticket) => ticket.id === view.id,
      )?.steps[0]?.state,
    ).toBe('queued');

    await db.prisma.run.update({
      where: { id: turn.id },
      data: { status: 'running', blockedReason: null },
    });

    expect(shownOf(await service.get(developerMember, view.id), 'plan')).toEqual([
      { state: 'running', blockedReason: null },
    ]);
  });

  test('Given a ticket started without a plan, when a resolver session on its key is queued for its turn, then its resolve Step says queued with no reason, and a session queued on another key moves nothing', async () => {
    const { service } = builderOver();
    const view = await service.start(
      { key: 'PAY-502', projectId, withPlan: false },
      developerMember,
    );
    const other = await service.start(
      { key: 'PAY-503', projectId, withPlan: false },
      developerMember,
    );
    const delivery = await db.prisma.ticket.create({
      data: {
        tenantId: developerOwns.tenantId,
        ownerId: developerOwns.ownerId,
        projectId,
        key: 'PAY-502',
        slot: 1,
        status: 'in_progress',
      },
      select: { id: true },
    });
    await sessionOf({
      actorType: 'resolver',
      status: 'queued',
      blockedReason: null,
      planId: null,
      followUpTicketId: delivery.id,
    });

    expect(shownOf(await service.get(developerMember, view.id), 'resolve')).toEqual([
      { state: 'queued', blockedReason: null },
    ]);
    expect(shownOf(await service.get(developerMember, other.id), 'resolve')).toEqual([
      { state: 'pending', blockedReason: null },
    ]);
  });
});
