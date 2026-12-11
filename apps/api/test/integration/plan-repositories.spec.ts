import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { REPOSITORIES_NOTICE } from '../../src/plans/plans.constants';
import { PlansService } from '../../src/plans/plans.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { PlanTicketViewsService } from '../../src/plans/implementation/plan-ticket-views.service';
import type { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { ProjectQueriesService } from '../../src/projects/project-queries.service';
import { planningOver, type TestPlanning } from './planning-over';
import { PlanRepositoriesUtils } from '../../src/plans/utils/plan-repositories.utils';
import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ProjectsService } from '../../src/projects/projects.service';
import { ProjectRulesUtils } from '../../src/projects/utils/project-rules.utils';
import { ScanPlanUtils } from '../../src/projects/utils/scan-plan.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import type { PlanTicketsRef } from '../../src/runs/runs.interface';
import type { SettingsService } from '../../src/settings/settings.service';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import {
  createProject,
  developer,
  developerMember,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
} from './database';

// A plan's repositories changed while its conversation goes on, through the real PlansService and
// ProjectsService over a migrated PostgreSQL database: from the Plan tab (the repositories it adds and takes
// out) and from the planner's update_plan (the names it gives). A plan without tickets, so that its view needs no session.

let db: TestDatabase;
let planning: TestPlanning;
let rows: PrismaPlanRepository;
let plans: PlansService;
let checkout: string;
let payments: string;
let billing: string;
let planId: string;
// The development seed's developer, as the notices of their changes name them.
let DEVELOPER_NAME: string;

// A collaborator these changes never reach, typed as whatever the constructor asks.
const unreached = <T>(): T => ({}) as T;

beforeAll(async () => {
  db = await migratedDatabase();
  DEVELOPER_NAME = (
    await db.prisma.user.findUniqueOrThrow({ where: { id: DEVELOPMENT_SEED.userId } })
  ).name;
  const mapper = new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper());
  const transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  planning = planningOver(db);
  rows = planning.plans;
  const projectRows = new PrismaProjectRepository(
    db.prisma,
    mapper,
    new PrismaErrorsUtils(),
    transactions,
  );
  const projects = new ProjectsService(
    projectRows,
    mapper,
    unreached<SettingsService>(),
    unreached<CodeHostsService>(),
    unreached<ConnectorsService>(),
    unreached<TicketTrackersService>(),
    new ScheduleUtils(),
    new ProjectRulesUtils(new ScheduleUtils()),
    new ScanPlanUtils(),
    transactions,
  );
  plans = new PlansService(
    rows,
    planning.conversation,
    planning.mapper,
    projects,
    new ProjectQueriesService(projectRows),
    unreached<RunQueueService>(),
    {
      planRunFactsOf: (plans: readonly PlanTicketsRef[]) =>
        Promise.resolve(
          plans.map(() => ({ activeRun: null, planningCostUsd: 0, implementationCostUsd: 0 })),
        ),
    } as unknown as RunQueriesService,
    // A plan without tickets: its tickets' view is empty.
    {
      of: () => Promise.resolve([]),
      mergedCountsOf: (_: unknown, plans: readonly unknown[]) =>
        Promise.resolve(plans.map(() => 0)),
    } as unknown as PlanTicketViewsService,
    unreached(),
    unreached(),
    new PlanRulesUtils(),
    new PlanRepositoriesUtils(),
    tenancyOver(db.prisma).members,
    new OwnershipUtils(),
  );
  checkout = (await createProject(db.prisma, 'checkout')).id;
  payments = (await createProject(db.prisma, 'payments')).id;
  billing = (await createProject(db.prisma, 'billing')).id;
  await createProject(db.prisma, 'ledger');
  // Two repositories of one name, on two workspaces of the code host; and one on no code host.
  const api = await createProject(db.prisma, 'api');
  await db.prisma.project.update({ where: { id: api.id }, data: { codeHostRepo: 'acme/api' } });
  const labsApi = await createProject(db.prisma, 'labs-api');
  await db.prisma.project.update({
    where: { id: labsApi.id },
    data: { name: 'api', codeHostRepo: 'acme-labs/api' },
  });
  const local = await createProject(db.prisma, 'local');
  await db.prisma.project.update({
    where: { id: local.id },
    data: { codeHost: null, codeHostRepo: null },
  });
  await db.prisma.project.updateMany({
    where: { id: { in: [checkout, payments, billing, api.id, labsApi.id, local.id] } },
    data: { enabled: true },
  });
}, 60_000);

afterAll(() => db.close());

// A plan on checkout, its brief already read by a turn: nothing waits for the planner.
beforeEach(async () => {
  planId = await rows.create({
    owner: developer,
    title: 'Checkout retries',
    epicKey: null,
    createEpic: false,
    projectIds: [checkout],
    brief: 'Retry on a timeout',
    documentationProjectId: null,
  });
  await db.prisma.planMessage.deleteMany({ where: { planId } });
});

const lastMessage = async () => (await planning.conversation.messages(planId)).at(-1);

describe("A plan's repositories changed while its conversation goes on, on a migrated PostgreSQL database", () => {
  test('Given the dashboard adding payments, when it is saved, then the plan has it and the conversation says so in its owner’s name, a notice of the dashboard that waits for the next turn', async () => {
    const plan = await plans.update(developerMember, planId, { addProjectIds: [payments] });

    expect(plan.repositories.map((repository) => repository.name)).toEqual([
      'checkout',
      'payments',
    ]);
    expect(DEVELOPER_NAME).not.toBe('');
    expect(await lastMessage()).toMatchObject({
      role: 'system',
      content: `${DEVELOPER_NAME} added payments to the plan. The planner reads it from its next turn.`,
      runId: null,
    });
    expect(await planning.conversation.countUnanswered(planId)).toBe(1);
  });

  test('Given a change that takes payments out and one that only renames the plan, when each is saved, then the first is told, and the second tells nothing', async () => {
    await plans.update(developerMember, planId, { addProjectIds: [payments] });

    await plans.update(developerMember, planId, { removeProjectIds: [payments] });
    await plans.update(developerMember, planId, { title: 'Checkout retries on timeouts' });

    expect(
      (await planning.conversation.messages(planId)).map((message) => message.content),
    ).toEqual([
      `${DEVELOPER_NAME} added payments to the plan. The planner reads it from its next turn.`,
      `${DEVELOPER_NAME} took payments out of the plan.`,
    ]);
  });

  test('Given the planner adding payments while the Plan tab, read before it, adds billing, when both are saved, then the plan has both: neither change undoes the other', async () => {
    await plans.update(developerMember, planId, {
      addProjectIds: await plans.repositoriesNamed(developer, planId, ['payments']),
    });

    const plan = await plans.update(developerMember, planId, { addProjectIds: [billing] });

    expect(plan.repositories.map((repository) => repository.name).sort()).toEqual([
      'billing',
      'checkout',
      'payments',
    ]);
  });

  test('Given a change adding a repository already in the plan, or taking out one not in it, when it is saved, then the plan and its conversation stay as they were', async () => {
    await plans.update(developerMember, planId, {
      addProjectIds: [checkout],
      removeProjectIds: [payments],
    });

    expect((await rows.findById(developer, planId))?.projects.map(({ name }) => name)).toEqual([
      'checkout',
    ]);
    expect(await planning.conversation.messages(planId)).toEqual([]);
  });

  test('Given the plan on checkout only, when checkout is taken out, then it is refused PLAN_WITHOUT_REPOSITORY', async () => {
    await expect(
      plans.update(developerMember, planId, { removeProjectIds: [checkout] }),
    ).rejects.toMatchObject({ code: 'PLAN_WITHOUT_REPOSITORY' });
  });

  test('Given ledger, which is not enabled, when it is added, then it is refused REPOSITORY_NOT_ENABLED and the plan and its conversation stay as they were', async () => {
    const ledger = await db.prisma.project.findFirstOrThrow({ where: { name: 'ledger' } });

    await expect(
      plans.update(developerMember, planId, { addProjectIds: [ledger.id] }),
    ).rejects.toMatchObject({ code: 'REPOSITORY_NOT_ENABLED' });
    expect((await rows.findById(developer, planId))?.projects.map(({ name }) => name)).toEqual([
      'checkout',
    ]);
    expect(await planning.conversation.messages(planId)).toEqual([]);
  });

  test("Given the planner's update_plan naming payments, when it is saved, then the plan keeps checkout and has payments, the notice naming the planner; a name of no project is refused UNKNOWN_REPOSITORY_NAMES; no name adds nothing", async () => {
    const addProjectIds = await plans.repositoriesNamed(developer, planId, ['payments']);
    await plans.change(
      developer,
      planId,
      { summary: 'Retries', addProjectIds },
      REPOSITORIES_NOTICE.planner,
    );

    expect(addProjectIds).toEqual([payments]);
    expect((await rows.findById(developer, planId))?.projects.map(({ name }) => name)).toEqual([
      'checkout',
      'payments',
    ]);
    expect(await lastMessage()).toMatchObject({
      content: 'The planner added payments to the plan. The planner reads it from its next turn.',
    });
    await expect(plans.repositoriesNamed(developer, planId, ['billing2'])).rejects.toMatchObject({
      code: 'UNKNOWN_REPOSITORY_NAMES',
    });
    expect(await plans.repositoriesNamed(developer, planId, [])).toEqual([]);
  });

  test('Given two repositories named api, when the planner names api, then it is refused AMBIGUOUS_REPOSITORY_NAME with their slugs; by its slug, one is named', async () => {
    await expect(plans.repositoriesNamed(developer, planId, ['api'])).rejects.toMatchObject({
      code: 'AMBIGUOUS_REPOSITORY_NAME',
      message: expect.stringMatching(
        /^api names several repositories: name the one meant by its slug, (acme\/api, acme-labs\/api|acme-labs\/api, acme\/api)$/,
      ),
    });

    const named = await plans.repositoriesNamed(developer, planId, ['acme-labs/api']);

    expect(named).toHaveLength(1);
    expect(
      (await db.prisma.project.findUniqueOrThrow({ where: { id: named[0] ?? '' } })).codeHostRepo,
    ).toBe('acme-labs/api');
  });

  test('Given a repository on no code host, which the dashboard does not show, when the planner names it, then it is refused UNKNOWN_REPOSITORY_NAMES, and the names it offers are not its', async () => {
    const refusal = plans.repositoriesNamed(developer, planId, ['local']);

    await expect(refusal).rejects.toMatchObject({ code: 'UNKNOWN_REPOSITORY_NAMES' });
    await expect(refusal).rejects.not.toMatchObject({
      message: expect.stringMatching(/the repositories are .*\blocal\b/),
    });
  });
});
