import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import type {
  SeededFailedSession,
  SeededFolderRefusal,
  SeededStoppedSession,
} from './support.interface';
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
    pullRequestId: stopped.pullRequestId ?? null,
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

// A resolver's session its machine refused to start for folders (D206): its run, failed a minute ago, with
// those folders as the API's ending of it writes them, its ticket waiting and the human action it left. An
// id used again replaces the session of the run before.
export const seedFolderRefusal = async (refused: SeededFolderRefusal): Promise<void> => {
  const actionId = await seedFailedSession({
    projectId: refused.projectId,
    ticketKey: refused.ticketKey,
    failureKind: 'job_refused',
    failure: refused.failure,
  });
  await onE2eDatabase(async (client) => {
    await client.query('DELETE FROM runs WHERE id = $1', [refused.runId]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, project_id, review_ticket_id, slot, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, model, error, failure_kind)
       SELECT $1, t.tenant_id, t.owner_id, a.id, t.project_id, t.id, 1, 'manual', 'failed', now() - interval '2 minutes', now() - interval '1 minute', now() - interval '1 minute', 0, 'claude', 'sonnet', $2, 'job_refused'
       FROM tickets t CROSS JOIN actors a WHERE t.key = $3 AND a.type = 'resolver'`,
      [refused.runId, refused.failure, refused.ticketKey],
    );
    for (const [position, folder] of refused.folders.entries()) {
      await client.query(
        `INSERT INTO run_refused_folders (run_id, position, kind, path)
         VALUES ($1, $2, $3::"RefusedFolderKind", $4)`,
        [refused.runId, position, folder.kind, folder.path],
      );
    }
    await client.query('UPDATE human_actions SET run_id = $1 WHERE id = $2', [
      refused.runId,
      actionId,
    ]);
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
