import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { planAdrSelect } from '../../src/plans/plan.mapper';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { createProject, migratedDatabase, type TestDatabase, developer } from './database';
import { planningOver, type TestPlanning } from './planning-over';

// The four lists that were JSON in a column and are rows (D111), each read back
// in the order it was written; the harness's servers are member-settings.spec.ts's.
let db: TestDatabase;
let planning: TestPlanning;
let runs: RunRepositories;
let projectId: string;
let planId: string;
let plannerId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  planning = planningOver(db);
  runs = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: db.transactions,
  });
  projectId = (await createProject(db.prisma, 'checkout')).id;
  planId = await planning.plans.create({
    owner: developer,
    title: 'Webhook alerts',
    epicKey: null,
    createEpic: false,
    projectIds: [projectId],
    brief: 'Alert on missing webhooks',
    documentationProjectId: null,
  });
  ({ id: plannerId } = await db.prisma.actor.create({
    data: { type: 'planner', name: 'Planner', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

const ENDED = {
  status: 'succeeded' as const,
  finishedAt: new Date(),
  durationMs: 1000,
  numTurns: 3,
  costUsd: null,
  summary: 'done',
  error: null,
  failureKind: null,
  sandbox: null,
  refusedFolders: [],
};

describe('The lists of the model, as rows (D111)', () => {
  test('Given an ADR saved with its tags, then saved again with others, when it is read, then it has the last ones, in their order', async () => {
    // given
    const tagsOf = async (id: string) =>
      planning.mapper.toAdr(
        await db.prisma.planAdr.findUniqueOrThrow({ where: { id }, select: planAdrSelect }),
      ).tags;
    const id = await planning.drafts.saveAdr(developer, planId, null, {
      title: 'Alert after an hour',
      tags: ['webhooks', 'alerts', 'retries'],
      body: 'Context',
    });

    // when, then
    expect(id).not.toBeNull();
    expect(await tagsOf(id ?? '')).toEqual(['webhooks', 'alerts', 'retries']);
    await planning.drafts.saveAdr(developer, planId, id, {
      title: 'Alert after an hour',
      tags: ['slack', 'alerts'],
      body: 'Context',
    });
    expect(await tagsOf(id ?? '')).toEqual(['slack', 'alerts']);
  });

  test('Given a question asked with its options, when the plan is read, then they are in the order the planner gave them', async () => {
    const { id: runId } = await db.prisma.run.create({
      data: { ...developer, actorId: plannerId, slot: 1, trigger: 'manual', planId },
      select: { id: true },
    });
    await planning.conversation.askQuestions(
      {
        planId,
        runId,
        questions: [
          {
            question: 'Which channel?',
            recommendation: 'The team one',
            why: 'It is read',
            options: ['A new one', 'The alerts one', 'None'],
          },
        ],
      },
      new Date(),
    );

    const [question] = await planning.conversation.openQuestions(planId);

    expect(question.options).toEqual(['A new one', 'The alerts one', 'None']);
  });

  test("Given a running session whose harness denied tools, when its ending is recorded and then another arrives late, then the tools are the first ending's, in their order", async () => {
    // given
    const { id } = await db.prisma.run.create({
      data: { ...developer, actorId: plannerId, slot: 1, trigger: 'manual', status: 'running' },
      select: { id: true },
    });

    // when
    const first = await runs.lifecycle.finish(id, {
      ...ENDED,
      permissionDenials: ['WebFetch', 'Bash', 'Write'],
    });
    const late = await runs.lifecycle.finish(id, { ...ENDED, permissionDenials: ['Edit'] });

    // then
    expect([first, late]).toEqual(['recorded', 'not_running']);
    expect((await runs.views.findDetail(developer, id, null))?.permissionDenials).toEqual([
      'WebFetch',
      'Bash',
      'Write',
    ]);
  });
});
