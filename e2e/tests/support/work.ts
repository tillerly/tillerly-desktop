import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import type { SeededHumanAction } from './support.interface';

// What waits for the member on Work.

// Work as the end-to-end tests seed it: its path, and a human action of the member put in the
// database as an agent would have asked it.
export const WORK = '/work';

// A human action of the member on a project of theirs, added a minute ago: its id, for its URL.
export const seedHumanAction = (action: SeededHumanAction): Promise<string> =>
  onE2eDatabase(async (client) => {
    const id = randomUUID();
    await client.query(
      `INSERT INTO human_actions (id, tenant_id, member_id, project_id, actor_type, slot, ticket_key, pull_request_id, message, done, done_at, created_at)
       SELECT $1, tenant_id, member_id, id, $2::"ActorType", $3, $4, $5, $6, $7,
         CASE WHEN $7 THEN now() ELSE NULL END, now() - interval '1 minute'
       FROM projects WHERE id = $8`,
      [
        id,
        action.actorType,
        action.slot,
        action.ticketKey,
        action.pullRequestId,
        action.message,
        action.done,
        action.projectId,
      ],
    );
    return id;
  });
