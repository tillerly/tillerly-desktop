import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import { DEVELOPER } from '../../stack/stack.constants';
import type { SeededPermissionRequest, SeededSessionTickets } from './support.interface';

// The Permission requests the specs need while the stack runs no Runner (D154): a running
// resolver's session with a pending request, another request of it, the tickets a session worked on,
// and the session ended.
//
// A resolver's session of the member running on Claude Code, and a Permission request it asked a
// minute ago, pending, as the Runner's post leaves it (D154): the stack runs no Runner. Ids used again
// replace the session of the run before, its request with it.
export const seedPermissionRequest = (seeded: SeededPermissionRequest): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM runs WHERE id = $1`, [seeded.runId]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, harness_key, model)
       SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'running', now() - interval '3 minutes', now() - interval '2 minutes', 'claude', 'sonnet'
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
       WHERE u.email = $2 AND a.type = 'resolver'`,
      [seeded.runId, DEVELOPER.email],
    );
    await client.query(
      `INSERT INTO permission_requests (id, tenant_id, member_id, run_id, kind, target, asked_at)
       SELECT $1, tenant_id, member_id, id, 'command', $2, now() - interval '1 minute'
       FROM runs WHERE id = $3`,
      [seeded.requestId, seeded.target, seeded.runId],
    );
  });

// Another request of a session seeded already, asked after the first — half a minute ago —, pending.
export const seedAnotherPermissionRequest = (seeded: SeededPermissionRequest): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `INSERT INTO permission_requests (id, tenant_id, member_id, run_id, kind, target, asked_at)
       SELECT $1, tenant_id, member_id, id, 'command', $2, now() - interval '30 seconds'
       FROM runs WHERE id = $3`,
      [seeded.requestId, seeded.target, seeded.runId],
    );
  });

// The tickets a seeded session worked on, as its claims and its work left them: each claimed by the
// member's resolver on the project, in its status, changed when given, and linked to the session
// (runs_tickets). A key used again replaces the ticket of the run before.
export const seedSessionTickets = (seeded: SeededSessionTickets): Promise<void> =>
  onE2eDatabase(async (client) => {
    for (const ticket of seeded.tickets) {
      const id = randomUUID();
      await client.query(`DELETE FROM tickets WHERE key = $1`, [ticket.key]);
      await client.query(
        `INSERT INTO tickets (id, tenant_id, owner_id, project_id, key, slot, status, claimed_at, updated_at)
         SELECT $1, tenant_id, member_id, id, $2, 1, $3::"TicketStatus", now() - interval '1 hour', now() - make_interval(mins => $4)
         FROM projects WHERE id = $5`,
        [id, ticket.key, ticket.status, ticket.changedMinutesAgo, seeded.projectId],
      );
      await client.query(`INSERT INTO runs_tickets (run_id, ticket_id) VALUES ($1, $2)`, [
        seeded.runId,
        id,
      ]);
    }
  });

// The seeded session ended, as its Runner's report would end it: no running session of the
// member's is left behind for the specs after it.
export const endSeededSession = (runId: string): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `UPDATE runs SET status = 'cancelled', finished_at = now(), error = 'Ended by an end-to-end test'
        WHERE id = $1 AND status = 'running'`,
      [runId],
    );
  });
