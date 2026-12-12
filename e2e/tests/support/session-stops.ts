import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import type { SeededFailedSession, SeededStoppedSession } from './support.interface';
import { seedTicket } from './tickets';

// The stopped sessions of the end-to-end tests (D159), written in the stack's database: a
// resolver's session that stopped with its questions or failed, the ticket resumed meanwhile, and
// the answers and the follow-ups a stop left.
//
// A resolver's session that stopped on its ticket (D159): the ticket waits for the member on an
// enabled project of theirs, and resolver 1's human action holds its questions. Its id, for its URL.
export const seedStoppedSession = async (stopped: SeededStoppedSession): Promise<string> => {
  await seedTicket({
    projectId: stopped.projectId,
    key: stopped.ticketKey,
    branch: `feat/${stopped.ticketKey}`,
    pullRequestId: null,
    status: 'needs_human',
  });
  return onE2eDatabase(async (client) => {
    await client.query('UPDATE projects SET enabled = true WHERE id = $1', [stopped.projectId]);
    const id = randomUUID();
    await client.query(
      `INSERT INTO human_actions (id, tenant_id, member_id, project_id, actor_type, slot, ticket_key, message, tried, done, created_at)
       SELECT $1, tenant_id, member_id, id, 'resolver', 1, $2, $3, $4, false, now() - interval '1 minute'
       FROM projects WHERE id = $5`,
      [
        id,
        stopped.ticketKey,
        stopped.questions.map((question) => question.question).join('\n'),
        stopped.tried,
        stopped.projectId,
      ],
    );
    for (const [position, question] of stopped.questions.entries()) {
      const questionId = randomUUID();
      await client.query(
        `INSERT INTO human_action_questions (id, human_action_id, position, question, recommendation, why)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [questionId, id, position, question.question, question.recommendation, question.why],
      );
      for (const [optionPosition, text] of question.options.entries()) {
        await client.query(
          'INSERT INTO human_action_question_options (question_id, position, text) VALUES ($1, $2, $3)',
          [questionId, optionPosition, text],
        );
      }
    }
    return id;
  });
};

// A resolver's session that failed on its ticket (D159): the ticket waits for the member on an
// enabled project of theirs, and resolver 1's human action says it could not go on, with its failure's
// kind and words, as the API adds it on the run's end. Its id, for its URL.
export const seedFailedSession = async (failed: SeededFailedSession): Promise<string> => {
  await seedTicket({
    projectId: failed.projectId,
    key: failed.ticketKey,
    branch: `feat/${failed.ticketKey}`,
    pullRequestId: null,
    status: 'needs_human',
  });
  return onE2eDatabase(async (client) => {
    await client.query('UPDATE projects SET enabled = true WHERE id = $1', [failed.projectId]);
    const id = randomUUID();
    await client.query(
      `INSERT INTO human_actions (id, tenant_id, member_id, project_id, actor_type, slot, ticket_key, message, failure_kind, done, created_at)
       SELECT $1, tenant_id, member_id, id, 'resolver', 1, $2, $3, $4, false, now() - interval '1 minute'
       FROM projects WHERE id = $5`,
      [
        id,
        failed.ticketKey,
        `The session could not go on\n${failed.failure}`,
        failed.failureKind,
        failed.projectId,
      ],
    );
    return id;
  });
};

// The ticket resumed meanwhile, from its page or by a teammate: it no longer waits for an answer.
export const resumeMeanwhile = (ticketKey: string): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`UPDATE tickets SET status = 'in_progress' WHERE key = $1`, [ticketKey]);
  });

// The answers kept for a stopped session's questions, in order.
export const answersOf = (humanActionId: string): Promise<(string | null)[]> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ answer: string | null }>(
      'SELECT answer FROM human_action_questions WHERE human_action_id = $1 ORDER BY position',
      [humanActionId],
    );
    return rows.map((row) => row.answer);
  });

// The resolver sessions queued to follow a ticket up: its resumptions.
export const followUpsOf = (ticketKey: string): Promise<number> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ count: string }>(
      `SELECT count(*) AS count FROM runs r JOIN tickets t ON t.id = r.review_ticket_id
       WHERE t.key = $1`,
      [ticketKey],
    );
    return Number(rows[0]?.count ?? 0);
  });
