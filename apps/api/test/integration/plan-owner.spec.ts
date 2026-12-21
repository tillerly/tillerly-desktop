import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { assertFound } from '../../src/common/assert';
import { PlanDraftsService } from '../../src/plans/drafts/plan-drafts.service';
import { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import { PlanPublishingService } from '../../src/plans/publishing/plan-publishing.service';
import { PlanNotFound } from '../../src/plans/plans.errors';
import { PlanConversationService } from '../../src/plans/plan-conversation.service';
import { PlansService } from '../../src/plans/plans.service';
import { planningOver, type TestPlanning } from './planning-over';
import type {
  AdrDraftBody,
  DomainTermBody,
  TicketDraftBody,
} from '../../src/plans/drafts/drafts.types';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaPlanDraftRepository } from '../../src/plans/drafts/prisma/prisma-plan-draft.repository';
import type { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { PlanQuestionsUtils } from '../../src/plans/utils/plan-questions.utils';
import { PlanRepositoriesUtils } from '../../src/plans/utils/plan-repositories.utils';
import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { CurrentMember } from '../../src/members/members.interface';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import {
  addMember,
  createProject,
  developer,
  signedInAs,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
} from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// Every change of a plan is its owner's (D68), through the real PlansService over a
// migrated PostgreSQL database: a colleague is refused PLAN_NOT_YOURS before anything else is read or
// written. What a refused change would have needed past that check is a double that is never reached.

let db: TestDatabase;
let planning: TestPlanning;
let rows: PrismaPlanRepository;
let plans: PlansService;
let projectId: string;
let colleague: CurrentMember;
let planId: string;
const cancelled: string[] = [];

// A collaborator a refused change never reaches, typed as whatever the constructor asks.
const unreached = <T>(): T => ({}) as T;

beforeAll(async () => {
  db = await migratedDatabase();
  planning = planningOver(db);
  rows = planning.plans;
  plans = new PlansService(
    rows,
    planning.conversation,
    unreached(),
    unreached(),
    unreached(),
    {
      cancelPlanRuns: (_tenant: OwnerRef, id: string) => Promise.resolve(void cancelled.push(id)),
    } as unknown as RunQueueService,
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    new PlanRulesUtils(),
    new PlanRepositoriesUtils(),
    tenancyOver(db.prisma).members,
    new OwnershipUtils(),
  );
  projectId = (await createProject(db.prisma, 'checkout')).id;
  colleague = signedInAs({
    ...developer,
    memberId: await addMember(db.prisma, 'plan-colleague'),
  });
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  cancelled.length = 0;
  planId = await rows.create({
    owner: developer,
    title: 'Webhook alerts',
    epicKey: null,
    createEpic: true,
    projectIds: [projectId],
    brief: 'Alert on missing webhooks',
    documentationProjectId: null,
  });
});

const draftsOver = () =>
  new PlanDraftsService(
    plans,
    planning.publishing,
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
    unreached(),
  );

const unchanged = async () => {
  const plan = await rows.findById(developer, planId);
  expect(plan?.title).toBe('Webhook alerts');
  expect(await planning.conversation.messages(planId)).toHaveLength(1); // its brief, and nothing since
  expect(cancelled).toEqual([]);
};

describe('A plan is changed by its owner only (D68)', () => {
  test('Given a colleague, when they change the plan, write to its planner or delete it, then each is refused PLAN_NOT_YOURS and the plan stays as it was', async () => {
    const refusals = [
      () => plans.update(colleague, planId, { title: 'Taken' }),
      () =>
        new PlanConversationService(
          plans,
          planning.conversation,
          unreached(),
          new PlanQuestionsUtils(),
          new PlanRulesUtils(),
        ).sendMessage(colleague, planId, { content: 'Go on', answers: [] }),
      () => plans.delete(colleague, planId),
    ];

    for (const refused of refusals) {
      await expect(refused()).rejects.toMatchObject({ code: 'PLAN_NOT_YOURS' });
    }
    await unchanged();
  });

  test('Given a colleague, when they save or delete any draft of the plan, then each is refused PLAN_NOT_YOURS', async () => {
    const drafts = draftsOver();
    const draft = { planId, id: 'draft-1' };
    const refusals = [
      () => drafts.saveTicket(colleague, { planId, input: {} as TicketDraftBody }),
      () => drafts.deleteTicket(colleague, draft),
      () => drafts.saveAdr(colleague, { planId, input: {} as AdrDraftBody }),
      () => drafts.deleteAdr(colleague, draft),
      () => drafts.saveDomainTerm(colleague, { planId, input: {} as DomainTermBody }),
      () => drafts.deleteDomainTerm(colleague, draft),
    ];

    for (const refused of refusals) {
      await expect(refused()).rejects.toMatchObject({ code: 'PLAN_NOT_YOURS' });
    }
    await unchanged();
  });

  test('Given a colleague, when they publish the plan, implement it or start one of its tickets, then each is refused PLAN_NOT_YOURS', async () => {
    const publishing = new PlanPublishingService(
      plans,
      rows,
      planning.publishing,
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      new DateFormatUtils(),
    );
    const implementation = new PlanImplementationService(
      plans,
      planning.implementation,
      unreached(),
      unreached(),
      unreached(),
      unreached(),
    );
    const refusals = [
      () => publishing.start(colleague, planId, { withoutDocumentation: false }),
      () => implementation.request(colleague, planId),
      () => implementation.startTicket(colleague, { planId, ticketId: 'ticket-1' }),
    ];

    for (const refused of refusals) {
      await expect(refused()).rejects.toMatchObject({ code: 'PLAN_NOT_YOURS' });
    }
    await unchanged();
  });

  test("Given its owner's write of the plan as they read it, when a Reassign moves the plan before the write lands, then the write matches nothing, writes nothing, and is refused as a fresh read would: PLAN_NOT_YOURS", async () => {
    // The plan as its owner read it, before it moved: the read every write checks first.
    const read = assertFound(
      await rows.findById(developer, planId),
      () => new PlanNotFound(planId),
    );
    const asRead = Object.assign(Object.create(plans) as PlansService, {
      getOwnedOrThrow: () => Promise.resolve(read),
    });
    const drafts = new PlanDraftsService(
      asRead,
      planning.publishing,
      planning.drafts,
      unreached(),
      unreached(),
      unreached(),
      unreached(),
      unreached(),
    );
    await db.prisma.plan.update({ where: { id: planId }, data: { ownerId: colleague.memberId } });

    await expect(
      drafts.saveAdr(developer, {
        planId,
        input: { title: 'Alert after an hour', tags: ['alerts'], body: 'Context' },
      }),
    ).rejects.toMatchObject({ code: 'PLAN_NOT_YOURS' });
    expect(await db.prisma.planAdr.count({ where: { planId } })).toBe(0);
  });

  test("Given its owner's Delete of the plan as they read it, when a Reassign moves the plan before the delete lands, then nothing is deleted, and it is refused PLAN_NOT_YOURS", async () => {
    const read = assertFound(
      await rows.findById(developer, planId),
      () => new PlanNotFound(planId),
    );
    const asRead = Object.assign(Object.create(plans) as PlansService, {
      getOwnedOrThrow: () => Promise.resolve(read),
    });
    await db.prisma.plan.update({ where: { id: planId }, data: { ownerId: colleague.memberId } });

    await expect(asRead.delete(developer, planId)).rejects.toMatchObject({
      code: 'PLAN_NOT_YOURS',
    });
    expect(await rows.findById(developer, planId)).not.toBeNull();
  });

  test("Given its owner, when they withdraw a ticket that is not the plan's, then it is refused PLAN_TICKET_NOT_FOUND, not as another member's plan", async () => {
    const implementation = new PlanImplementationService(
      plans,
      planning.implementation,
      unreached(),
      unreached(),
      unreached(),
      unreached(),
    );

    await expect(
      implementation.withdraw(developer, { planId, ticketId: 'another-plans-ticket' }, new Date()),
    ).rejects.toMatchObject({ code: 'PLAN_TICKET_NOT_FOUND' });
  });

  test("Given a ticket draft saved as its owner read it, when the draft or a blocker of it was deleted meanwhile, then nothing is written: the write is the plan's that changed, not a server error", async () => {
    const drafts = new PrismaPlanDraftRepository(
      db.prisma,
      new PrismaErrorsUtils(),
      new OptionalUtils(),
      db.transactions,
    );
    const data = {
      projectId,
      type: 'story' as const,
      title: 'Alert after an hour',
      impactedService: 'webhooks',
      storyPoints: 3,
      priority: 'Medium' as const,
      description: '## Context',
    };
    const write = { planId, data, position: 1, changed: false, placements: [], at: new Date() };

    const saved = {
      draftGone: await drafts.saveTicket(developer, {
        ...write,
        existingId: 'deleted-meanwhile',
        blockedBy: [],
      }),
      blockerGone: await drafts.saveTicket(developer, {
        ...write,
        existingId: null,
        blockedBy: ['deleted-meanwhile'],
      }),
    };

    expect(saved).toEqual({ draftGone: null, blockerGone: null });
    expect(await db.prisma.planTicket.count({ where: { planId } })).toBe(0);
  });

  test('Given a plan that does not exist, or one of another organization, when anyone changes it, then it is not found', async () => {
    await expect(plans.delete(colleague, 'no-such-plan')).rejects.toMatchObject({
      code: 'PLAN_NOT_FOUND',
    });
    await expect(
      plans.delete({ tenantId: 'org-other', memberId: developer.memberId }, planId),
    ).rejects.toMatchObject({ code: 'PLAN_NOT_FOUND' });
    await unchanged();
  });

  test('Given its owner, when they delete the plan, then its sessions are stopped and it is gone', async () => {
    await plans.delete(developer, planId);

    expect(cancelled).toEqual([planId]);
    expect(await rows.findById(developer, planId)).toBeNull();
  });
});
