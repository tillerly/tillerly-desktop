import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import { BUILDER_FLOW } from '../../src/builder/builder.constants';
import { BuilderService } from '../../src/builder/builder.service';
import { PlannedTicketsService } from '../../src/builder/planned-tickets.service';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { StepSessionUtils } from '../../src/builder/utils/step-session.utils';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { PlannedEntryUtils } from '../../src/builder/utils/planned-entry.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import type { PlanTicketViewsService } from '../../src/plans/implementation/plan-ticket-views.service';
import { PlanMapper } from '../../src/plans/plan.mapper';
import { PlansService } from '../../src/plans/plans.service';
import { PlanQueriesService } from '../../src/plans/plan-queries.service';
import type { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { planningOver, type TestPlanning } from './planning-over';
import { DocumentationUtils } from '../../src/plans/publishing/utils/documentation.utils';
import { PlanRepositoriesUtils } from '../../src/plans/utils/plan-repositories.utils';
import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import type { PullRequestSyncService } from '../../src/work/pull-request-sync/pull-request-sync.service';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { TicketsService } from '../../src/work/tickets/tickets.service';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketOwnershipUtils } from '../../src/work/tickets/utils/ticket-ownership.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import type { TicketStatus } from '../../src/work/work.types';
import {
  createProject,
  developer,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
} from './database';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The tickets of a plan of Plans in the Builder (D80), over a migrated PostgreSQL database: the real
// repositories of Planning and of the Builder, the real PlansService, PlanImplementationService,
// PlannedTicketsService and BuilderService. The resolvers' tickets and the run queue are what they
// answer: each test says the status of the resolvers' ticket of a key, and the queue records what it
// is asked to cancel.

let db: TestDatabase;
let planning: TestPlanning;
let rows: PrismaPlanRepository;
let builderTickets: PrismaBuilderTicketRepository;
let plans: PlansService;
let implementation: PlanImplementationService;
let planned: PlannedTicketsService;
let builder: BuilderService;
let checkout: string;
let payments: string;
let planId: string;
let ticketIds: Record<string, string>;
// The status of the resolvers' ticket of each key; none for a key no resolver claimed. Cancel, as
// the real one, cancels it.
let delivered: Partial<Record<string, TicketStatus>>;
const cancelledPlanTickets: string[] = [];
// The planned tickets the queue was asked a session for.
const enqueued: string[] = [];
// Why each of those sessions was queued (CONTEXT.md, Trigger).
const triggers: string[] = [];

// A collaborator these use cases never reach, typed as whatever the constructor asks.
const unreached = <T>(): T => ({}) as T;

// The queue as the plans and the Builder ask it: the cancels and the sessions queued, recorded.
const queueOver = () =>
  ({
    cancelPlanRuns: () => Promise.resolve(),
    cancelTicketRuns: () => Promise.resolve(),
    cancelPlanTicketRuns: (_tenant: unknown, id: string) =>
      Promise.resolve(void cancelledPlanTickets.push(id)),
    enqueueImplementation: ({
      planTicketId,
      trigger,
    }: {
      planTicketId: string;
      trigger: string;
    }) => {
      enqueued.push(planTicketId);
      triggers.push(trigger);
      return Promise.resolve();
    },
  }) as unknown as RunQueueService;

beforeAll(async () => {
  db = await migratedDatabase();
  const projects = new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper());
  const planMapper = new PlanMapper(
    projects,
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );
  planning = planningOver(db, planMapper);
  rows = planning.plans;
  const flow = new BuilderFlowUtils(new OptionalUtils());
  builderTickets = new PrismaBuilderTicketRepository(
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
  const queue = queueOver();
  const deliveryTickets = {
    findByKey: (_tenant: unknown, { key }: { key: string }) => {
      const status = delivered[key];
      return Promise.resolve(status ? { status, updatedAt: new Date(0) } : null);
    },
    cancel: (_tenant: unknown, { key }: { key: string }) =>
      Promise.resolve(void (delivered[key] &&= 'cancelled')),
  } as unknown as TicketsService & TicketQueriesService;
  plans = new PlansService(
    rows,
    planning.conversation,
    planMapper,
    unreached(),
    unreached(),
    queue,
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    new PlanRulesUtils(),
    new PlanRepositoriesUtils(),
    tenancyOver(db.prisma).members,
    new OwnershipUtils(),
  );
  implementation = new PlanImplementationService(
    plans,
    planning.implementation,
    unreached(),
    queue,
    new ErrorUtils(),
    holders(),
  );
  planned = new PlannedTicketsService(
    builderTickets,
    new PlanQueriesService(planning.plans, planning.implementation),
    implementation,
    deliveryTickets,
    flow,
    new PlannedEntryUtils(),
    new ErrorUtils(),
  );
  builder = new BuilderService(
    builderTickets,
    unreached(),
    flow,
    unreached(),
    plans,
    implementation,
    unreached(),
    deliveryTickets,
    deliveryTickets,
    unreached(),
    queue,
    { refresh: () => Promise.resolve() } as unknown as PullRequestSyncService,
    new OwnershipUtils(),
    new ErrorUtils(),
    unreached(),
    unreached(),
    new StepSessionUtils(),
  );
  checkout = (await createProject(db.prisma, 'checkout')).id;
  payments = (await createProject(db.prisma, 'payments')).id;
  await db.prisma.project.updateMany({ data: { enabled: true } });
}, 60_000);

afterAll(() => db.close());

// A plan of Plans on checkout and payments: its first two tickets published, the third a draft, its implementation
// requested. No Builder ticket.
beforeEach(async () => {
  delivered = {};
  cancelledPlanTickets.length = 0;
  enqueued.length = 0;
  triggers.length = 0;
  await db.prisma.builderTicket.deleteMany();
  await db.prisma.run.deleteMany();
  await db.prisma.ticket.deleteMany();
  planId = await rows.create({
    owner: developer,
    title: 'Plan duration in the drawer',
    epicKey: null,
    createEpic: false,
    projectIds: [checkout, payments],
    brief: 'Show the plan duration',
    documentationProjectId: null,
  });
  const draft = (position: number, projectId: string, ticketKey: string | null) =>
    db.prisma.planTicket.create({
      data: {
        planId,
        projectId,
        position,
        type: 'story',
        title: `step ${position}`,
        impactedService: 'drawer',
        storyPoints: 3,
        description: '## Context',
        ticketKey,
        publishedAt: ticketKey ? new Date() : null,
      },
      select: { id: true },
    });
  const keys = [`PD-${planId.slice(-4)}-1`, `PD-${planId.slice(-4)}-2`];
  ticketIds = {
    [keys[0] ?? '']: (await draft(1, checkout, keys[0] ?? null)).id,
    [keys[1] ?? '']: (await draft(2, payments, keys[1] ?? null)).id,
    draft: (await draft(3, checkout, null)).id,
  };
  await planning.implementation.requestImplementation(developer, planId, new Date());
});

// The resolvers' tickets and the run queue's reads, as they are: what a resolver's claim reads.
const resolversTickets = () =>
  new PrismaTicketRepository(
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
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
// Who holds a ticket, read in the database by the real service: what a start asks before it queues.
const holders = () =>
  new TicketsService(
    resolversTickets(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    new TicketOwnershipUtils(),
    unreached(),
    unreached(),
  );
const sessions = () =>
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
const resolverActor = async () =>
  (
    (await db.prisma.actor.findUnique({ where: { type: 'resolver' }, select: { id: true } })) ??
    (await db.prisma.actor.create({
      data: { type: 'resolver', name: 'Resolver', description: '' },
      select: { id: true },
    }))
  ).id;

const [first, second] = [0, 1].map((index) => () => Object.keys(ticketIds)[index] ?? '');
const inBuilder = async (key: string) => builderTickets.findByKey(developer, key);
// The Builder tickets of this test's plan: the plans of the tests before stay implementing.
const ofThisPlan = () => db.prisma.builderTicket.count({ where: { planTicket: { planId } } });
const stateOf = async (key: string, step: string) =>
  (await inBuilder(key))?.steps.find((candidate) => candidate.step === step)?.state;

describe('The tickets of a plan of Plans in the Builder (D80), on a migrated PostgreSQL database', () => {
  test('Given Implement on a plan, when its tickets enter the Builder, then each published one is a planned Builder ticket of the plan owner, T<N> of its plan, plan and publish done; the draft does not enter; entering again changes nothing', async () => {
    await planned.enterPlan(developer, planId);
    await planned.enterPlan(developer, planId);

    const ticket = await inBuilder(first());
    expect(ticket).toMatchObject({
      origin: 'planned',
      owner: developer,
      summary: 'step 1',
      projectId: checkout,
      planId: null,
      planTicket: { planId, planTitle: 'Plan duration in the drawer', position: 1 },
      status: 'active',
    });
    expect(
      BUILDER_FLOW.map(
        (step) => `${step}:${ticket?.steps.find((one) => one.step === step)?.state}`,
      ),
    ).toEqual([
      'plan:done',
      'publish:done',
      'resolve:pending',
      'pull_request:pending',
      'ci:pending',
      'qa:pending',
      'merge:pending',
    ]);
    expect(await inBuilder(second())).toMatchObject({ planTicket: { position: 2 } });
    expect(await ofThisPlan()).toBe(2);
  });

  test('Given a plan whose published tickets are ready, when Implement requests it, then their sessions are queued by the schedule; when a Start without a plan requests it, by the member', async () => {
    // The plan's two published tickets read ready, whatever their blockers.
    const ready = {
      of: () =>
        Promise.resolve(
          [first(), second()].map((key) => ({
            id: ticketIds[key],
            projectId: checkout,
            ticketKey: key,
            implementation: { state: 'ready' },
          })),
        ),
    } as unknown as PlanTicketViewsService;
    const requests = new PlanImplementationService(
      plans,
      planning.implementation,
      ready,
      queueOver(),
      new ErrorUtils(),
      holders(),
    );

    await requests.request(developer, planId);

    expect(triggers).toEqual(['schedule', 'schedule']);

    triggers.length = 0;
    await requests.requestAtStart(developer, planId);

    expect(triggers).toEqual(['manual', 'manual']);
  });

  test("Given a ticket a resolver pushed with its pull request open, and one already merged, when they enter, then the first's Steps catch up — resolve done, its pull request awaited — and the merged one stays out", async () => {
    delivered = { [first()]: 'pr_open', [second()]: 'merged' };

    await planned.enterPlan(developer, planId);

    expect(await stateOf(first(), 'resolve')).toBe('done');
    expect(await stateOf(first(), 'pull_request')).toBe('waiting');
    expect(await inBuilder(second())).toBeNull();
  });

  test('Given a session queued on a ticket of the plan, when its key enters, then the ticket is in the Builder; a key of no plan ticket puts nothing in', async () => {
    await planned.enterKey(developer, second());
    await planned.enterKey(developer, 'NOPE-1');

    expect(await inBuilder(second())).toMatchObject({ origin: 'planned' });
    expect(await ofThisPlan()).toBe(1);
  });

  test('Given the service starting with plans already implementing, when it boots, then their published tickets enter', async () => {
    planned.onApplicationBootstrap();

    await vi.waitFor(async () => expect(await ofThisPlan()).toBe(2));
  });

  test('Given a planned Builder ticket, when its owner cancels it, then it leaves the Builder, the plan keeps the ticket withdrawn from its implementation with its sessions not claimed stopped, and it does not enter again — until Start again, after which it does', async () => {
    await planned.enterPlan(developer, planId);
    const ticket = await inBuilder(first());

    await builder.cancel(developer, ticket?.id ?? '');

    const id = ticketIds[first()] ?? '';
    expect(await inBuilder(first())).toBeNull();
    expect(cancelledPlanTickets).toEqual([id]);
    const withdrawn = (await rows.findById(developer, planId))?.tickets.find(
      (candidate) => candidate.id === id,
    );
    expect(withdrawn?.implementationWithdrawnAt).toBeInstanceOf(Date);
    await planned.enterPlan(developer, planId);
    await planned.enterKey(developer, first());
    expect(await inBuilder(first())).toBeNull();

    await implementation.startTicket(developer, { planId, ticketId: id });
    await planned.enterKey(developer, first());
    expect(await inBuilder(first())).toMatchObject({ origin: 'planned' });
  });

  test('Given a planned Builder ticket that is no longer cancellable, when its owner cancels it, then the cancel is refused and the plan keeps the ticket as it was: not withdrawn, its sessions not stopped', async () => {
    await planned.enterPlan(developer, planId);
    const ticket = await inBuilder(first());
    await db.prisma.builderTicket.update({
      where: { id: ticket?.id ?? '' },
      data: { status: 'done' },
    });

    await expect(builder.cancel(developer, ticket?.id ?? '')).rejects.toMatchObject({
      code: 'BUILDER_TICKET_MERGED',
    });

    const id = ticketIds[first()] ?? '';
    const kept = (await rows.findById(developer, planId))?.tickets.find(
      (candidate) => candidate.id === id,
    );
    expect(kept?.implementationWithdrawnAt).toBeNull();
    expect(cancelledPlanTickets).toEqual([]);
  });

  test('Given a planned Builder ticket a resolver had taken, when its owner cancels it and starts it again, then its session, started before the ticket entered the Builder again, takes its cancelled ticket again at its claim — from the start of its own Builder ticket', async () => {
    const projectId = checkout;
    const deliveryTicket = await resolversTickets().create({
      owner: developer,
      projectId,
      key: first(),
      slot: 1,
      status: 'in_progress',
    });
    delivered = { [first()]: 'in_progress' };
    await planned.enterPlan(developer, planId);
    await builder.cancel(developer, (await inBuilder(first()))?.id ?? '');
    await db.prisma.ticket.update({
      where: { id: deliveryTicket?.id ?? '' },
      data: { status: 'cancelled', updatedAt: new Date(Date.now() - 1_000) },
    });
    const id = ticketIds[first()] ?? '';
    await implementation.startTicket(developer, { planId, ticketId: id });
    const run = await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        actorId: await resolverActor(),
        slot: 1,
        projectId,
        planTicketId: id,
        trigger: 'manual',
      },
      select: { id: true },
    });
    // The dispatch does not wait for the RunQueued that puts the ticket back in the Builder: what
    // the session would have known, had it been read when it started.
    const atItsStart = await sessions().planWork.startedFor(run.id);
    const reclaim = (builderStartedAt: Date | null) =>
      resolversTickets().reclaimClosed({
        projectId,
        key: first(),
        slot: 1,
        summary: null,
        branch: null,
        owner: developer,
        builderStartedAt,
      });
    expect(atItsStart?.builderStartedAt).toBeNull();
    expect(await reclaim(atItsStart?.builderStartedAt ?? null)).toBe(0);

    await planned.enterKey(developer, first());

    const entered = await inBuilder(first());
    expect(entered).toMatchObject({ origin: 'planned', status: 'active' });
    const atItsClaim = await sessions().planWork.startedFor(run.id);
    expect(atItsClaim).toEqual({
      key: first(),
      summary: expect.any(String),
      type: expect.any(String),
      branch: null,
      builderStartedAt: entered?.createdAt,
    });
    expect(await reclaim(atItsClaim?.builderStartedAt ?? null)).toBe(1);
  });

  test('Given a planned ticket a resolver holds open, when its owner starts it, then it is refused TICKET_HELD_BY_ANOTHER naming the resolver, no session is queued and its withdrawal stays; once its pull request is declined, it starts', async () => {
    const id = ticketIds[first()] ?? '';
    const held = await resolversTickets().create({
      owner: developer,
      projectId: checkout,
      key: first(),
      slot: 2,
      status: 'pr_open',
    });
    const withdrawnAt = async () =>
      (await db.prisma.planTicket.findUniqueOrThrow({ where: { id } })).implementationWithdrawnAt;
    await implementation.withdraw(developer, { planId, ticketId: id }, new Date());

    await expect(
      implementation.startTicket(developer, { planId, ticketId: id }),
    ).rejects.toMatchObject({
      code: 'TICKET_HELD_BY_ANOTHER',
      message: `${first()} belongs to resolver 2`,
    });
    expect(enqueued).toEqual([]);
    expect(await withdrawnAt()).toBeInstanceOf(Date);

    await db.prisma.ticket.update({
      where: { id: held?.id ?? '' },
      data: { status: 'declined' },
    });
    await implementation.startTicket(developer, { planId, ticketId: id });
    expect(enqueued).toEqual([id]);
    expect(await withdrawnAt()).toBeNull();
  });

  test('Given a ticket of the plan active in the Builder, when the plan is deleted, then it is refused PLAN_TICKET_IN_BUILDER; once it is done, the plan goes and the Builder ticket keeps its history without it', async () => {
    await planned.enterKey(developer, first());

    await expect(plans.delete(developer, planId)).rejects.toMatchObject({
      code: 'PLAN_TICKET_IN_BUILDER',
      message: `T1 (${first()}) is in the Builder: cancel it there before deleting the plan`,
    });
    await db.prisma.builderTicket.updateMany({ data: { status: 'done' } });
    await plans.delete(developer, planId);

    expect(await rows.findById(developer, planId)).toBeNull();
    expect(await inBuilder(first())).toMatchObject({
      status: 'done',
      origin: 'started',
      planTicket: null,
    });
  });
});
