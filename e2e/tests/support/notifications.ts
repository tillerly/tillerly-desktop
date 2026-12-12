import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import { DEVELOPER } from '../../stack/stack.constants';
import type { SeededOpenedAction } from './support.interface';

// The member's notifications as the specs set them up (D158, D161): a human action opened with its
// event in the outbox, and the member's mutes read and put back to the default.
//
// A human action opened for the member on a project of theirs, as the API's write opens one (D158):
// its row and, in the same transaction, its HumanActionOpened in the outbox, not handled — which the
// API's outbox delivers at its next pass (every minute). Its id, for its URL.
export const seedOpenedAction = (opened: SeededOpenedAction): Promise<string> =>
  onE2eDatabase(async (client) => {
    const id = randomUUID();
    await client.query('BEGIN');
    const { rows } = await client.query<{ tenant_id: string; member_id: string }>(
      `INSERT INTO human_actions (id, tenant_id, member_id, project_id, actor_type, slot, ticket_key, message, done, created_at)
       SELECT $1, tenant_id, member_id, id, 'resolver', 1, $2, $3, false, now()
       FROM projects WHERE id = $4
       RETURNING tenant_id, member_id`,
      [id, opened.ticketKey, opened.message, opened.projectId],
    );
    const owner = rows[0];
    await client.query(
      `INSERT INTO domain_events (tenant_id, name, subject_key, payload)
       VALUES ($1, 'HumanActionOpened', $2, $3)`,
      [
        owner?.tenant_id,
        opened.ticketKey,
        // The whole event, as the API's DomainEventMapper stores it.
        JSON.stringify({
          name: 'HumanActionOpened',
          payload: { humanActionId: id, memberId: owner?.member_id },
        }),
      ],
    );
    await client.query('COMMIT');
    return id;
  });

// The member's notification mutes as the API keeps them (D161, D179: the person's): the default
// for a person with no row.
export const developerMuted = (): Promise<string[]> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ muted_notifications: string[] }>(
      `SELECT s.muted_notifications FROM user_settings s
       JOIN users u ON u.id = s.user_id
       WHERE u.email = $1`,
      [DEVELOPER.email],
    );
    return rows[0]?.muted_notifications ?? Array.from(DEFAULT_MUTED);
  });

// The member's mutes back to the default: what the other specs expect.
export const resetDeveloperMutes = (): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `UPDATE user_settings SET muted_notifications = $2 WHERE user_id IN (
         SELECT u.id FROM users u WHERE u.email = $1)`,
      [DEVELOPER.email, Array.from(DEFAULT_MUTED)],
    );
  });

// What a person who never chose mutes: another agent's failed session (D161).
const DEFAULT_MUTED = ['session_failed'] as const;
