import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { planningOver } from './planning-over';
import { createProject, migratedDatabase, type TestDatabase, developer } from './database';

// The repository a plan publishes its ADRs and terms on, kept one of its repositories by every
// write, through PrismaPlanRepository on a migrated PostgreSQL database: the one chosen is stored;
// a change taking it out, or a write naming one the plan no longer has, leaves the plan to none in
// the same write; a change choosing it and one taking it out at once never leave it on a repository
// it does not have; a change keeping it keeps it; the project deleted leaves none (ON DELETE SET
// NULL).
//
// Seen failing (three) with the last statement of `change` removed.

let db: TestDatabase;
let plans: PrismaPlanRepository;
let checkout: string;
let payments: string;
let planId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  plans = planningOver(db).plans;
  checkout = (await createProject(db.prisma, 'checkout')).id;
  payments = (await createProject(db.prisma, 'payments')).id;
}, 60_000);

afterAll(() => db.close());

// A plan on both repositories, publishing on payments.
beforeEach(async () => {
  planId = await plans.create({
    owner: developer,
    title: 'Checkout retries',
    epicKey: null,
    createEpic: true,
    projectIds: [checkout, payments],
    brief: 'Retry on a timeout',
    documentationProjectId: payments,
  });
});

const chosenOf = async (id: string) =>
  (await plans.findById(developer, id))?.documentationProjectId;

describe('The repository a plan publishes on, on a migrated PostgreSQL database', () => {
  test('Given a plan publishing on one of its repositories, when it is read, then it names it', async () => {
    expect(await chosenOf(planId)).toBe(payments);
  });

  test('Given a plan publishing on payments, when a change takes payments out of its repositories, then it publishes on none chosen, in the same write', async () => {
    await plans.change(developer, planId, { removeProjectIds: [payments] });

    expect(await chosenOf(planId)).toBeNull();
  });

  test('Given a plan on checkout only, when a write names payments to publish on, then the same write leaves it to none: every statement keeps it one of the plan’s repositories', async () => {
    await plans.change(developer, planId, { removeProjectIds: [payments] });

    await plans.change(developer, planId, { documentationProjectId: payments });

    expect(await chosenOf(planId)).toBeNull();
  });

  test('Given a change choosing payments and one taking payments out, when both run at once, then the plan never publishes on a repository it does not have', async () => {
    await plans.change(developer, planId, { documentationProjectId: null });

    await Promise.allSettled([
      plans.change(developer, planId, { documentationProjectId: payments }),
      plans.change(developer, planId, { removeProjectIds: [payments] }),
    ]);

    expect(await chosenOf(planId)).toBeNull();
  });

  test('Given a change that keeps payments, when it is written, then the plan still publishes on it', async () => {
    await plans.change(developer, planId, { title: 'Retries', addProjectIds: [checkout] });

    expect(await chosenOf(planId)).toBe(payments);
  });

  test('Given the project a plan publishes on, when it is deleted, then the plan publishes on none chosen (ON DELETE SET NULL)', async () => {
    const gone = (await createProject(db.prisma, 'gone')).id;
    const id = await plans.create({
      owner: developer,
      title: 'Gone',
      epicKey: null,
      createEpic: true,
      projectIds: [gone],
      brief: 'Brief',
      documentationProjectId: gone,
    });

    await db.prisma.project.delete({ where: { id: gone } });

    expect(await chosenOf(id)).toBeNull();
  });
});
