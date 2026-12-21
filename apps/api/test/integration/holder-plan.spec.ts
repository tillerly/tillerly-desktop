import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { BuilderStepState } from '../../src/builder/builder.types';
import type { CurrentMember } from '../../src/members/members.interface';
import type { ImportedTicketData } from '../../src/plans/plans.interface';
import { PlanConversationService } from '../../src/plans/plan-conversation.service';
import { PlansService } from '../../src/plans/plans.service';
import type { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { PlanQuestionsUtils } from '../../src/plans/utils/plan-questions.utils';
import { PlanRepositoriesUtils } from '../../src/plans/utils/plan-repositories.utils';
import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import {
  createProject,
  developer,
  developerMember,
  developerOwns,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
} from './database';
import { planningOver, type TestPlanning } from './planning-over';

// The plan of a ticket started in the Builder, through the real repository and services over a migrated
// PostgreSQL database: started without a plan, it only holds its ticket — no brief, and a message to
// its planner refused PLAN_WITHOUT_PLANNER with no turn queued —, told by its Builder ticket's plan
// Step skipped; started with a plan, it opens with its brief and its messages go to the planner.

let db: TestDatabase;
let planning: TestPlanning;
let rows: PrismaPlanRepository;
let conversation: PlanConversationService;
let projectId: string;
const turns: string[] = [];

// A collaborator these cases never reach, typed as whatever the constructor asks.
const unreached = <T>(): T => ({}) as T;

const T1: ImportedTicketData = {
  ticketKey: 'PAY-610',
  branch: null,
  type: 'task',
  title: 'Retry the refunds',
  impactedService: 'payments',
  storyPoints: 3,
  priority: 'Medium',
  description: 'Retry a refused refund once.',
};

beforeAll(async () => {
  db = await migratedDatabase();
  planning = planningOver(db);
  rows = planning.plans;
  const plans = new PlansService(
    rows,
    planning.conversation,
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    new PlanRulesUtils(),
    new PlanRepositoriesUtils(),
    tenancyOver(db.prisma).members,
    new OwnershipUtils(),
  );
  // The real reads of the plan's owner and of a held write; the view a sent message answers is not
  // what these cases read, and stands in here.
  const ownedBy = {
    getOwnedOrThrow: (viewer: CurrentMember, id: string) => plans.getOwnedOrThrow(viewer, id),
    whyNotHeld: (viewer: CurrentMember, id: string) => plans.whyNotHeld(viewer, id),
    get: () => Promise.resolve(null),
  } as unknown as PlansService;
  conversation = new PlanConversationService(
    ownedBy,
    planning.conversation,
    {
      enqueuePlanTurn: (id: string) => Promise.resolve(void turns.push(id)),
    } as unknown as RunQueueService,
    new PlanQuestionsUtils(),
    new PlanRulesUtils(),
  );
  projectId = (await createProject(db.prisma, 'refunds')).id;
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  turns.length = 0;
  await db.prisma.builderTicket.deleteMany({});
});

// A plan imported for a Builder ticket of T1, with its brief or none, the ticket's plan Step in a state.
const startedPlan = async (brief: string | null, planStep: BuilderStepState) => {
  const planId = await rows.createImported({
    owner: developer,
    title: `${T1.ticketKey} ${T1.title}`,
    epicKey: null,
    projectId,
    brief,
    ticket: T1,
    at: new Date(),
  });
  await db.prisma.builderTicket.create({
    data: {
      tenantId: developerOwns.tenantId,
      ownerId: developerOwns.ownerId,
      key: T1.ticketKey,
      summary: T1.title,
      projectId,
      planId,
      steps: { create: [{ step: 'plan', state: planStep }] },
    },
  });
  return planId;
};

describe('The plan of a ticket started in the Builder (D228)', () => {
  test('Given a ticket started without a plan, when its plan is read and written to, then it holds the ticket with no brief, and a message is refused PLAN_WITHOUT_PLANNER with no turn queued', async () => {
    const planId = await startedPlan(null, 'skipped');

    const plan = await rows.findById(developer, planId);
    expect(plan?.builderTicket).toMatchObject({ key: T1.ticketKey, startedWithoutPlan: true });
    expect(await planning.conversation.messages(planId)).toEqual([]);

    await expect(
      conversation.sendMessage(developerMember, planId, { content: 'Grill me', answers: [] }),
    ).rejects.toMatchObject({ code: 'PLAN_WITHOUT_PLANNER' });
    expect(turns).toEqual([]);
    expect(await planning.conversation.messages(planId)).toEqual([]);
  });

  test('Given a ticket started with a plan, when its plan is read and written to, then it opens with its brief, and a message goes to its planner', async () => {
    const planId = await startedPlan('Review PAY-610', 'pending');

    const plan = await rows.findById(developer, planId);
    expect(plan?.builderTicket).toMatchObject({ key: T1.ticketKey, startedWithoutPlan: false });
    expect(await planning.conversation.messages(planId)).toHaveLength(1);

    await conversation.sendMessage(developerMember, planId, { content: 'Go on', answers: [] });
    expect(turns).toEqual([planId]);
  });
});
