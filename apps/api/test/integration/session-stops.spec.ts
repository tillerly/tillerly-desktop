import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { RunFailureKind } from '@tillerly/runner/protocol/runs/runs.types';
import { RunEventsService } from '../../src/runs/dispatch/run-events.service';
import type { RunFinishedEvent } from '../../src/runs/runs.interface';
import { RunsService } from '../../src/runs/views/runs.service';
import { SessionStopsService } from '../../src/work/stops/session-stops.service';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { humanActionOf, projectOf, runOf, ticketOf } from '../isolation/rows';
import { arrangeTenants, type Person, type Tenants } from '../isolation/tenants';

// A resolver's session that stops asks its member, not the ticket (D159), on the service started
// whole over a migrated PostgreSQL database: ask_questions makes the ticket wait and the human action
// hold its questions; the answers, through POST /api/tenants/:tenantId/human-actions/:id/answers, are written once and
// resume the ticket; a failed session asks its member, but for a cancel and an interruption; the
// run's page says why it stopped.
//
// `ask` on a ticket the resolver holds — the ticket `needs_human`, the item's message its
// questions, its stop with `tried` and the questions and options in order —; on another member's
// ticket refused `TICKET_*`, and nothing written; the answers over HTTP refused
// `SESSION_STILL_RUNNING` while the session that asked runs, then kept once it ended, the item
// done, one `manual` follow-up queued, and again `HUMAN_ACTION_ANSWERED`; a teammate's
// `HUMAN_ACTION_NOT_YOURS`, answers not one per question `HUMAN_ACTION_ANSWERS_MISMATCH`, an item
// that asks nothing `HUMAN_ACTION_NOT_ASKED`, a ticket resumed meanwhile `TICKET_NOT_WAITING`, each
// writing nothing; two answers at the same instant, one written; failed resolver sessions told
// through `RunEventsService` — `harness_missing` asks its member with its words, `interrupted`, a
// cancel and a success do not, and one that worked on two tickets asks on the one left in progress —, and the run's page with its stop, `fixPage: 'harness'`; a session
// that asked, its page's Why it stopped.
let app: IsolationApp;
let tenants: Tenants;

beforeAll(async () => {
  app = await startIsolationApp();
  tenants = await arrangeTenants(app);
}, 60_000);

afterAll(async () => {
  await app.close();
});

const QUESTIONS = [
  {
    question: 'Which currency for the totals?',
    recommendation: "EUR, the account's",
    why: "The ticket's examples are in €",
    options: ["Each invoice's own currency"],
  },
  {
    question: 'Keep the old /export endpoint?',
    recommendation: 'Keep it, deprecated',
    why: 'Two integrations still call it',
    options: [],
  },
];

// A ticket the person's resolver 1 holds, on an enabled project of theirs, and the session asking.
const heldTicket = async (person: Person) => {
  const prisma = app.db.prisma;
  const projectId = await projectOf(prisma, person);
  await prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
  const ticketId = await ticketOf(prisma, person, projectId);
  const { key } = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: { key: true },
  });
  const runId = await runOf(prisma, person, {
    actorType: 'resolver',
    status: 'running',
    projectId,
  });
  return { projectId, ticketId, key, runId };
};

const ownerOf = (person: Person) => ({
  tenantId: person.tenantId,
  memberId: person.memberId,
});

const askOn = async (person: Person) => {
  const ticket = await heldTicket(person);
  const asked = await app.get(SessionStopsService).ask({
    owner: ownerOf(person),
    projectId: ticket.projectId,
    slot: 1,
    runId: ticket.runId,
    key: ticket.key,
    tried: 'Implemented the CSV export; the totals need a currency the ticket does not say.',
    questions: QUESTIONS,
  });
  return { ticket, action: asked.action };
};

// The session that asked ended, as it does once it asked.
const ended = (runId: string) =>
  app.db.prisma.run.update({ where: { id: runId }, data: { status: 'succeeded' } });

// The session that finished: its id and its project.
interface FinishedRun {
  runId: string;
  projectId: string;
}

// How it finished: its status, and the kind of its failure when it failed.
interface FinishedHow {
  status: RunFinishedEvent['status'];
  kind: RunFailureKind | null;
}

const finishedEvent = (
  person: Person,
  run: FinishedRun,
  failure: FinishedHow,
): RunFinishedEvent => ({
  runId: run.runId,
  owner: ownerOf(person),
  actorType: 'resolver',
  slot: 1,
  projectId: run.projectId,
  planId: null,
  planTicketId: null,
  status: failure.status,
  summary: null,
  error: 'The harness did not start: spawn claude ENOENT',
  failureKind: failure.kind,
  sessionId: null,
});

describe('A resolver’s session that stops asks its member (D159), on the service started whole', () => {
  test('Given a ticket the resolver holds, when it asks its questions, then the ticket waits for its member and the human action holds them, what it tried and their options, in order — nothing else is written', async () => {
    const { ticket, action } = await askOn(tenants.developer);

    const { status } = await app.db.prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.ticketId },
      select: { status: true },
    });
    expect(status).toBe('needs_human');
    expect(action.message.split('\n')).toEqual(QUESTIONS.map((question) => question.question));
    expect(action.stop).toMatchObject({
      tried: 'Implemented the CSV export; the totals need a currency the ticket does not say.',
      failureKind: null,
      fixPage: null,
      ticketId: ticket.ticketId,
    });
    expect(
      action.stop?.questions.map(({ question, recommendation, options, answer }) => [
        question,
        recommendation,
        options,
        answer,
      ]),
    ).toEqual([
      [
        'Which currency for the totals?',
        "EUR, the account's",
        ["Each invoice's own currency"],
        null,
      ],
      ['Keep the old /export endpoint?', 'Keep it, deprecated', [], null],
    ]);
  });

  test('Given a ticket another member holds, when a resolver asks on it, then it is refused and nothing is written: no human action, the ticket as it was', async () => {
    const theirs = await heldTicket(tenants.stranger);
    const mine = await heldTicket(tenants.developer);

    await expect(
      app.get(SessionStopsService).ask({
        owner: ownerOf(tenants.developer),
        projectId: mine.projectId,
        slot: 1,
        runId: mine.runId,
        key: theirs.key,
        tried: 'Tried',
        questions: QUESTIONS,
      }),
    ).rejects.toMatchObject({ code: expect.stringMatching(/^TICKET_/) });
    expect(await app.db.prisma.humanAction.count({ where: { ticketKey: theirs.key } })).toBe(0);
    expect(
      (
        await app.db.prisma.ticket.findUniqueOrThrow({
          where: { id: theirs.ticketId },
          select: { status: true },
        })
      ).status,
    ).toBe('in_progress');
  });

  test('Given a stopped session’s questions, when its member answers them in Work, then — refused while the session that asked still runs — each answer is kept once it ended, the item is done and its ticket resumes at once, and answering again is refused', async () => {
    const { ticket, action } = await askOn(tenants.developer);
    const running = await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      `/api/tenants/:tenantId/human-actions/${action.id}/answers`,
      {
        answers: (action.stop?.questions ?? []).map((question) => ({
          questionId: question.id,
          answer: 'Too soon',
        })),
      },
    );
    await ended(ticket.runId);
    const answers = (action.stop?.questions ?? []).map((question, index) => ({
      questionId: question.id,
      answer: index === 0 ? "EUR, the account's" : 'Remove it after the next release',
    }));
    const path = `/api/tenants/:tenantId/human-actions/${action.id}/answers`;

    const answered = await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      path,
      { answers },
    );
    const again = await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      path,
      {
        answers,
      },
    );

    expect(running).toMatchObject({ status: 409, body: { code: 'SESSION_STILL_RUNNING' } });
    expect(answered.status).toBe(201);
    expect(again).toMatchObject({ status: 409, body: { code: 'HUMAN_ACTION_ANSWERED' } });
    const kept = await app.db.prisma.humanAction.findUniqueOrThrow({
      where: { id: action.id },
      select: { done: true, questions: { select: { answer: true }, orderBy: { position: 'asc' } } },
    });
    expect(kept).toEqual({
      done: true,
      questions: [{ answer: "EUR, the account's" }, { answer: 'Remove it after the next release' }],
    });
    const resumed = await app.db.prisma.run.findMany({
      where: { followUpTicketId: ticket.ticketId },
      select: { trigger: true },
    });
    expect(resumed).toEqual([{ trigger: 'manual' }]);
  });

  test('Given a stopped session’s questions, when they are answered by a teammate, or not each once, then each is refused and nothing is written', async () => {
    const { action } = await askOn(tenants.developer);
    const ids = (action.stop?.questions ?? []).map((question) => question.id);
    const path = `/api/tenants/:tenantId/human-actions/${action.id}/answers`;

    const teammate = await tenants.teammate.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      path,
      { answers: ids.map((questionId) => ({ questionId, answer: 'Mine' })) },
    );
    const partial = await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      path,
      { answers: [{ questionId: ids[0] ?? '', answer: 'Only one' }] },
    );

    expect(teammate).toMatchObject({ status: 403, body: { code: 'HUMAN_ACTION_NOT_YOURS' } });
    expect(partial).toMatchObject({ body: { code: 'HUMAN_ACTION_ANSWERS_MISMATCH' } });
    expect(
      await app.db.prisma.humanActionQuestion.count({
        where: { humanActionId: action.id, answer: { not: null } },
      }),
    ).toBe(0);
  });

  test('Given an item that asks nothing, and questions whose ticket was resumed meanwhile, when they are answered, then each is refused in its words and nothing is written', async () => {
    const plain = await humanActionOf(
      app.db.prisma,
      tenants.developer,
      await projectOf(app.db.prisma, tenants.developer),
    );
    const { ticket, action } = await askOn(tenants.developer);
    await ended(ticket.runId);
    await app.db.prisma.ticket.update({
      where: { id: ticket.ticketId },
      data: { status: 'in_progress' },
    });
    const answers = (action.stop?.questions ?? []).map((question) => ({
      questionId: question.id,
      answer: 'Late',
    }));

    const asksNothing = await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      `/api/tenants/:tenantId/human-actions/${plain}/answers`,
      { answers },
    );
    const notWaiting = await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/answers',
      `/api/tenants/:tenantId/human-actions/${action.id}/answers`,
      { answers },
    );

    expect(asksNothing).toMatchObject({ body: { code: 'HUMAN_ACTION_NOT_ASKED' } });
    expect(notWaiting).toMatchObject({ status: 409, body: { code: 'TICKET_NOT_WAITING' } });
    expect(
      await app.db.prisma.humanAction.count({
        where: { id: { in: [plain, action.id] }, done: true },
      }),
    ).toBe(0);
  });

  test('Given a stopped session’s questions, when they are answered twice at the same instant, then one answer is written and the other refused', async () => {
    const { ticket, action } = await askOn(tenants.developer);
    await ended(ticket.runId);
    const answersOf = (words: string) =>
      (action.stop?.questions ?? []).map((question) => ({
        questionId: question.id,
        answer: words,
      }));

    const settled = await Promise.allSettled(
      ['first', 'second'].map((words) =>
        app
          .get(SessionStopsService)
          .answer(ownerOf(tenants.developer), action.id, answersOf(words)),
      ),
    );

    expect(settled.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const answers = await app.db.prisma.humanActionQuestion.findMany({
      where: { humanActionId: action.id },
      select: { answer: true },
    });
    expect(new Set(answers.map((question) => question.answer)).size).toBe(1);
  });

  test('Given resolver sessions that failed, when their end is told, then each asks its member with its kind and where it is fixed — but a cancel and an interruption, and a session that succeeded', async () => {
    const run = await heldTicket(tenants.developer);
    const events = app.get(RunEventsService);
    const tried = async (
      status: RunFinishedEvent['status'],
      kind: RunFailureKind | null,
    ): Promise<string> => {
      const runId = await runOf(app.db.prisma, tenants.developer, {
        actorType: 'resolver',
        status,
        projectId: run.projectId,
      });
      await events.emitFinished(
        finishedEvent(tenants.developer, { runId, projectId: run.projectId }, { status, kind }),
      );
      return runId;
    };

    const missing = await tried('failed', 'harness_missing');
    const interrupted = await tried('failed', 'interrupted');
    const cancelled = await tried('cancelled', 'cancelled');
    const succeeded = await tried('succeeded', null);

    const asked = await app.db.prisma.humanAction.findMany({
      where: { runId: { in: [missing, interrupted, cancelled, succeeded] } },
      select: { runId: true, failureKind: true, message: true },
    });
    expect(asked).toEqual([
      {
        runId: missing,
        failureKind: 'harness_missing',
        message: 'The session could not go on\nThe harness did not start: spawn claude ENOENT',
      },
    ]);
    const page = await app.get(RunsService).get(ownerOf(tenants.developer), missing);
    expect(page.stop).toMatchObject({
      open: true,
      failureKind: 'harness_missing',
      fixPage: 'harness',
      questions: [],
    });

    // Done with, the stop stays on its page, waiting no more: nothing starts its ticket again by itself.
    await tenants.developer.caller.call(
      'POST /api/tenants/:tenantId/human-actions/:id/done',
      `/api/tenants/:tenantId/human-actions/${page.stop?.humanActionId}/done`,
    );
    const later = await app.get(RunsService).get(ownerOf(tenants.developer), missing);
    expect(later.stop).toMatchObject({ open: false, failureKind: 'harness_missing' });
  });

  test('Given a session that worked on two tickets and failed on the second, when its end is told, then the human action is on the second, though the first was linked first and changed since', async () => {
    const prisma = app.db.prisma;
    const first = await heldTicket(tenants.developer);
    const secondId = await ticketOf(prisma, tenants.developer, first.projectId);
    await prisma.runTicket.create({ data: { runId: first.runId, ticketId: first.ticketId } });
    await prisma.runTicket.create({ data: { runId: first.runId, ticketId: secondId } });
    await prisma.ticket.update({ where: { id: first.ticketId }, data: { status: 'pushed' } });
    const second = await prisma.ticket.findUniqueOrThrow({ where: { id: secondId } });

    await app
      .get(RunEventsService)
      .emitFinished(finishedEvent(tenants.developer, first, { status: 'failed', kind: 'timeout' }));

    const asked = await prisma.humanAction.findMany({
      where: { runId: first.runId },
      select: { ticketKey: true },
    });
    expect(asked).toEqual([{ ticketKey: second.key }]);
  });

  test('Given a session that asked, when its page is read, then Why it stopped is there: what it tried and its questions', async () => {
    const { ticket } = await askOn(tenants.developer);

    const page = await app.get(RunsService).get(ownerOf(tenants.developer), ticket.runId);

    expect(page.stop?.tried).toBe(
      'Implemented the CSV export; the totals need a currency the ticket does not say.',
    );
    expect(page.stop?.questions.map((question) => question.question)).toEqual(
      QUESTIONS.map((question) => question.question),
    );
  });
});
