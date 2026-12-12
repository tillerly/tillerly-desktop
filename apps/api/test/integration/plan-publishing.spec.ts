import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { PrismaPlanPublishingRepository } from '../../src/plans/publishing/prisma/prisma-plan-publishing.repository';
import { planningOver } from './planning-over';
import {
  createProject,
  migratedDatabase,
  type TestDatabase,
  developer,
  developerOwns,
} from './database';

// `PrismaPlanPublishingRepository` on a migrated PostgreSQL database: `finishPublishing` twice ends
// the plan once and announces its outcome once; `startPublishing` twice stores the repository with
// the status the first time, and the second writes nothing.
let db: TestDatabase;
let plans: PrismaPlanPublishingRepository;

beforeAll(async () => {
  db = await migratedDatabase();
  plans = planningOver(db).publishing;
}, 60_000);

afterAll(() => db.close());

const planEventsOf = async (planId: string) =>
  (await db.outbox.pending(0, 1000)).flatMap(({ event }) =>
    event &&
    'planId' in event.payload &&
    event.payload.planId === planId &&
    !('runId' in event.payload)
      ? [event.name]
      : [],
  );

describe('Ending the publishing of a plan, on a migrated PostgreSQL database', () => {
  test('Given a plan publishing, when its publishing ends twice, then only the first ends it and announces the outcome', async () => {
    // given
    const { id } = await db.prisma.plan.create({
      data: { ...developerOwns, title: 'Checkout', status: 'publishing' },
      select: { id: true },
    });
    const outcome = { status: 'published' as const, publishedAt: new Date() };

    // when
    const first = await plans.finishPublishing(id, outcome);
    const second = await plans.finishPublishing(id, {
      status: 'publish_failed',
      publishedAt: null,
    });

    // then
    expect({ first, second }).toEqual({ first: true, second: false });
    expect((await db.prisma.plan.findUniqueOrThrow({ where: { id } })).status).toBe('published');
    expect(await planEventsOf(id)).toEqual(['PlanPublished']);
  });
});

describe('Starting the publishing of a plan, on a migrated PostgreSQL database', () => {
  test('Given a plan and the repository Publish resolved, when it starts publishing twice, then the first stores that repository with the status, and the second writes nothing', async () => {
    // given
    const payments = await createProject(db.prisma, 'payments-start');
    const lending = await createProject(db.prisma, 'lending-start');
    const { id } = await db.prisma.plan.create({
      data: {
        ...developerOwns,
        title: 'Retries',
        status: 'draft',
        projects: { create: [{ projectId: payments.id }, { projectId: lending.id }] },
      },
      select: { id: true },
    });

    // when
    const first = await plans.startPublishing(developer, {
      planId: id,
      documentationProjectId: payments.id,
    });
    const second = await plans.startPublishing(developer, {
      planId: id,
      documentationProjectId: lending.id,
    });

    // then
    expect({ first, second }).toEqual({ first: 1, second: 0 });
    expect(
      await db.prisma.plan.findUniqueOrThrow({
        where: { id },
        select: { status: true, documentationProjectId: true },
      }),
    ).toEqual({ status: 'publishing', documentationProjectId: payments.id });
  });
});
