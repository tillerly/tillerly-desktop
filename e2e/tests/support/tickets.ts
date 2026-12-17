import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import type { SeededTicket } from './support.interface';

// The resolvers' tickets as the specs set them up, the stack running no Runner: a ticket claimed on
// a project of the member's, and the pull request a sync recorded for it.
//
// A ticket a resolver of the member claimed an hour ago on a project of theirs, as its claim would
// have written it (slot 1, the project's member its owner): the dashboard has no form for one, and the
// stack runs no Runner. A key used again replaces the ticket of the run before.
export const seedTicket = (ticket: SeededTicket): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM tickets WHERE key = $1`, [ticket.key]);
    await client.query(
      `INSERT INTO tickets (id, tenant_id, owner_id, project_id, key, slot, branch, pull_request_id, status, review_comment_cursor, head_commit, claimed_at, updated_at)
       SELECT $1, tenant_id, member_id, id, $2, 1, $3, $4, $5::"TicketStatus", $6, $8, now() - interval '1 hour', now()
       FROM projects WHERE id = $7`,
      [
        randomUUID(),
        ticket.key,
        ticket.branch,
        ticket.pullRequestId,
        ticket.status,
        ticket.reviewCommentCursor ?? null,
        ticket.projectId,
        ticket.headCommit ?? null,
      ],
    );
  });

// The cursor of the newest comment the review listener read on a ticket's pull request; null before it
// read one.
export const reviewCursorOf = (key: string): Promise<string | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ review_comment_cursor: string | null }>(
      'SELECT review_comment_cursor FROM tickets WHERE key = $1',
      [key],
    );
    return rows[0]?.review_comment_cursor ?? null;
  });

// The pull request the stack holds as a ticket's own, once a sync read it; null before.
export const pullRequestOf = (key: string): Promise<number | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ pull_request_id: number | null }>(
      'SELECT pull_request_id FROM tickets WHERE key = $1',
      [key],
    );
    return rows[0]?.pull_request_id ?? null;
  });
