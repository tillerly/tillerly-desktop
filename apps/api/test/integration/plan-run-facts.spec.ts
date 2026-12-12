import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { PrismaRunPlanWorkRepository } from '../../src/runs/prisma/prisma-run-plan-work.repository';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { runRepositoriesOver } from '../runs/run-repositories';
import {
  createProject,
  developer,
  developerOwns,
  migratedDatabase,
  type TestDatabase,
} from './database';

// What `RunPlanWorkRepository.planRunFactsOf` answers for a list of plans at once, on a migrated
// PostgreSQL database (D122): each plan its own active run, planning cost and implementation cost,
// in the order asked — a resolver's session on a plan's ticket costs its implementation and is no
// turn of the plan —; none for no plans. The statement budget counts the statements; this, what
// they answer.
let db: TestDatabase;
let planWork: PrismaRunPlanWorkRepository;
let projectId: string;
let plannerId: string;
let resolverId: string;

// What a session of the list's plans is for: its actor, its plan or its plan ticket, its cost.
interface SessionOf {
  actorId: string;
  status: RunStatus;
  costUsd: number | null;
  planId?: string;
  planTicketId?: string;
}

beforeAll(async () => {
  db = await migratedDatabase();
  planWork = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
  }).planWork;
  projectId = (await createProject(db.prisma)).id;
  ({ id: plannerId } = await db.prisma.actor.create({
    data: { type: 'planner', name: 'Planner', description: '' },
    select: { id: true },
  }));
  ({ id: resolverId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

// A plan of the member's with tickets at positions 1 to count; their ids, in order.
const planWithTickets = async (title: string, count: number) => {
  const { id: planId } = await db.prisma.plan.create({
    data: { ...developerOwns, title },
    select: { id: true },
  });
  const planTicketIds: string[] = [];
  for (let position = 1; position <= count; position += 1) {
    const { id } = await db.prisma.planTicket.create({
      data: {
        planId,
        projectId,
        position,
        type: 'task',
        title: `${title} ${position}`,
        impactedService: 'checkout',
        storyPoints: 1,
        description: '',
      },
      select: { id: true },
    });
    planTicketIds.push(id);
  }
  return { planId, planTicketIds };
};

const session = ({ actorId, status, costUsd, planId, planTicketId }: SessionOf) =>
  db.prisma.run.create({
    data: {
      ...developer,
      actorId,
      slot: 1,
      trigger: 'manual',
      status,
      costUsd,
      planId,
      planTicketId,
    },
    select: { id: true },
  });

describe('RunPlanWorkRepository.planRunFactsOf: the facts of a list of plans at once (D122), on a migrated PostgreSQL database', () => {
  test('Given three plans — one with planner turns and tickets worked, one with an active resolver on its ticket, one untouched —, when their facts are read, then each plan has its own, in the order asked', async () => {
    // given
    const worked = await planWithTickets('Worked', 2);
    const resolving = await planWithTickets('Resolving', 1);
    const untouched = await planWithTickets('Untouched', 0);
    const planner = { actorId: plannerId, planId: worked.planId };
    await session({ ...planner, status: 'succeeded', costUsd: 1 });
    await session({ ...planner, status: 'failed', costUsd: 2 });
    const turn = await session({ ...planner, status: 'queued', costUsd: null });
    const [first, second] = worked.planTicketIds;
    const resolver = { actorId: resolverId, status: 'succeeded' as const };
    await session({ ...resolver, planTicketId: first, costUsd: 0.5 });
    await session({ ...resolver, planTicketId: first, costUsd: 0.25 });
    await session({ ...resolver, planTicketId: second, costUsd: 1 });
    await session({
      actorId: plannerId,
      planId: resolving.planId,
      status: 'succeeded',
      costUsd: 4,
    });
    const [resolvingTicket] = resolving.planTicketIds;
    await session({ ...resolver, planTicketId: resolvingTicket, costUsd: 3 });
    await session({ ...resolver, status: 'running', planTicketId: resolvingTicket, costUsd: null });

    // when
    const facts = await planWork.planRunFactsOf([untouched, worked, resolving]);

    // then: a resolver's session on a plan's ticket costs its implementation and is no turn of the plan
    expect(facts).toEqual([
      { activeRun: null, planningCostUsd: 0, implementationCostUsd: 0 },
      {
        activeRun: {
          id: turn.id,
          actorType: 'planner',
          status: 'queued',
          blockedReason: null,
          startedAt: null,
        },
        planningCostUsd: 3,
        implementationCostUsd: 1.75,
      },
      { activeRun: null, planningCostUsd: 4, implementationCostUsd: 3 },
    ]);
  });

  test('Given no plans, when their facts are read, then there are none', async () => {
    await expect(planWork.planRunFactsOf([])).resolves.toEqual([]);
  });
});
