import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { PrismaPlanConversationRepository } from '../../src/plans/prisma/prisma-plan-conversation.repository';
import type { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { planningOver } from './planning-over';
import { QuestionNotOpen } from '../../src/plans/plans.errors';
import type { PlanQuestionInput } from '../../src/plans/plans.types';
import { createProject, migratedDatabase, type TestDatabase, developer } from './database';

// The planner's questions through Planning's Prisma repositories on a migrated PostgreSQL database:
// read back in the order asked; a new ask withdrawing the open one; an answer writing its message
// and answering its question; the open questions of several plans counted in one statement; an
// answer to a withdrawn question, or a second answer at once, refused with no message written; the
// CHECK refusing an answered question without its answer; the questions deleted with their plan,
// its sessions kept with their cost (D151).
//
// Seen failing (two) with `status: 'open'` taken out of the answer's `where`.

let db: TestDatabase;
let plans: PrismaPlanRepository;
let conversation: PrismaPlanConversationRepository;
let projectId: string;
let actorId: string;
let planId: string;
let runId: string;

const at = new Date('2026-10-06T10:00:00Z');

const channel: PlanQuestionInput = {
  question: 'Which Slack channel gets the alerts?',
  recommendation: 'The channel T3 already uses',
  why: 'They are about the same webhooks',
  options: ['A new channel'],
};

const cadence: PlanQuestionInput = {
  question: 'One alert per night or one per order?',
  recommendation: 'One per night',
  why: 'Fewer messages to read',
  options: [],
};

beforeAll(async () => {
  db = await migratedDatabase();
  ({ plans, conversation } = planningOver(db));
  projectId = (await createProject(db.prisma, 'checkout')).id;
  ({ id: actorId } = await db.prisma.actor.create({
    data: { type: 'planner', name: 'Planner', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  planId = await plans.create({
    owner: developer,
    title: 'BBVA webhook alerts',
    epicKey: null,
    createEpic: true,
    projectIds: [projectId],
    brief: 'Alert on missing webhooks',
    documentationProjectId: null,
  });
  ({ id: runId } = await db.prisma.run.create({
    data: { ...developer, actorId, slot: 1, trigger: 'manual', planId },
    select: { id: true },
  }));
});

const ask = (questions: PlanQuestionInput[], when = at) =>
  conversation.askQuestions({ planId, runId, questions }, when);

const userMessagesOf = async (id: string) =>
  (await conversation.messages(id)).filter((message) => message.role === 'user');

describe('The questions of a plan, on a migrated PostgreSQL database', () => {
  test('Given a turn asking two questions, when the plan is read, then both are open, in the order asked, with their options', async () => {
    const ids = await ask([channel, cadence]);

    const questions = await conversation.questions(planId);

    expect(questions.map((question) => question.id)).toEqual(ids);
    expect(questions.map((question) => question.status)).toEqual(['open', 'open']);
    expect(questions[0]).toMatchObject({ options: ['A new channel'], runId, answer: null });
  });

  test('Given an open question, when the planner asks again, then it is withdrawn in the same write and only the new one is open', async () => {
    await ask([channel]);

    const [again] = await ask([cadence], new Date(at.getTime() + 60_000));

    expect((await conversation.openQuestions(planId)).map((question) => question.id)).toEqual([
      again,
    ]);
    expect(await conversation.questions(planId)).toHaveLength(1);
  });

  test('Given two open questions, when the human answers one, then the message is written and that question is answered by it', async () => {
    const [first, second] = await ask([channel, cadence]);

    await conversation.addHumanMessage(developer, {
      planId,
      content: 'The T3 channel',
      answers: [{ questionId: first, answer: 'The channel T3 already uses' }],
      at,
    });

    const [message] = await userMessagesOf(planId).then((messages) => messages.slice(-1));
    const answered = await db.prisma.planQuestion.findUniqueOrThrow({ where: { id: first } });
    expect(answered).toMatchObject({
      status: 'answered',
      answer: 'The channel T3 already uses',
      answerMessageId: message.id,
    });
    expect((await conversation.openQuestions(planId)).map((question) => question.id)).toEqual([
      second,
    ]);
  });

  test('Given a plan with two questions, one answered, and a plan with none, when the list counts their open questions, then each has its own count, in the order of the ids', async () => {
    const [first] = await ask([channel, cadence]);
    await conversation.addHumanMessage(developer, {
      planId,
      content: 'The T3 channel',
      answers: [{ questionId: first, answer: 'The channel T3 already uses' }],
      at,
    });
    const quiet = await plans.create({
      owner: developer,
      title: 'Refunds in the ledger',
      epicKey: null,
      createEpic: false,
      projectIds: [projectId],
      brief: 'Write each refund in the ledger',
      documentationProjectId: null,
    });

    const counts = await conversation.openQuestionCounts([quiet, planId]);

    expect(counts).toEqual([0, 1]);
    await expect(conversation.openQuestionCounts([])).resolves.toEqual([]);
  });

  test('Given a question withdrawn by a new ask, when the human answers it, then QuestionNotOpen is thrown and no message is written', async () => {
    const [withdrawn] = await ask([channel]);
    await ask([cadence], new Date(at.getTime() + 60_000));
    const before = (await userMessagesOf(planId)).length;

    await expect(
      conversation.addHumanMessage(developer, {
        planId,
        content: 'Late',
        answers: [{ questionId: withdrawn, answer: 'A new channel' }],
        at,
      }),
    ).rejects.toBeInstanceOf(QuestionNotOpen);

    expect(await userMessagesOf(planId)).toHaveLength(before);
  });

  test('Given an open question, when two messages answer it at once, then exactly one is written and the other is refused', async () => {
    const [question] = await ask([channel]);
    const before = (await userMessagesOf(planId)).length;

    const results = await Promise.allSettled(
      ['The T3 channel', 'A new channel'].map((answer) =>
        conversation.addHumanMessage(developer, {
          planId,
          content: answer,
          answers: [{ questionId: question, answer }],
          at,
        }),
      ),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(await userMessagesOf(planId)).toHaveLength(before + 1);
  });

  test('Given the CHECK of the table, when a question is written answered without its answer, then PostgreSQL refuses it', async () => {
    const [question] = await ask([channel]);

    await expect(
      db.prisma.planQuestion.update({
        where: { id: question },
        data: { status: 'answered', answeredAt: at },
      }),
    ).rejects.toThrow(/violates check constraint "plan_questions_answer_given"/);
  });

  test('Given a plan with questions, when it is deleted, then its questions go with it', async () => {
    await ask([channel]);

    await plans.delete(developer, planId);

    expect(await db.prisma.planQuestion.count({ where: { planId } })).toBe(0);
  });

  test('Given a plan with a session that cost something, when it is deleted, then the session stays with its cost, linked to no plan (D151)', async () => {
    await db.prisma.run.update({ where: { id: runId }, data: { costUsd: 1.25 } });

    await plans.delete(developer, planId);

    expect(
      await db.prisma.run.findUniqueOrThrow({
        where: { id: runId },
        select: { planId: true, costUsd: true },
      }),
    ).toEqual({ planId: null, costUsd: 1.25 });
  });
});
