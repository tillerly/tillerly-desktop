import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { onE2eDatabase } from '../../stack/database';
import { DEVELOPER } from '../../stack/stack.constants';
import type { SeededTriage } from './support.interface';
import type { StackApi } from './stack-api';

// The Triage page and what its specs put in the stack.
export const TRIAGE = '/triage';

// A triage of the member on a project that succeeded five minutes ago, on its schedule, with the
// bugs it filed: each the human action asking to groom it, as report_created_ticket writes it. An id
// used again replaces the triage of the run before.
export const seedTriage = (triage: SeededTriage): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM runs WHERE id = $1`, [triage.id]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, project_id, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, model, cost_usd)
       SELECT $1, p.tenant_id, p.member_id, a.id, 1, p.id, 'schedule', 'succeeded', now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '5 minutes', 240000, 'claude', 'sonnet', 1.12
       FROM projects p CROSS JOIN actors a
       WHERE p.id = $2 AND a.type = 'triage'`,
      [triage.id, triage.projectId],
    );
    for (const key of triage.bugs) {
      await client.query(
        `INSERT INTO human_actions (id, tenant_id, member_id, project_id, actor_type, slot, ticket_key, run_id, message, created_at)
         SELECT $1, tenant_id, member_id, id, 'triage', 1, $2, $3, $4, now() - interval '6 minutes'
         FROM projects WHERE id = $5`,
        [
          randomUUID(),
          key,
          triage.id,
          `Groom "${key}", then start it from the Builder, or close it`,
          triage.projectId,
        ],
      );
    }
  });

// The project's Logs on the Datadog connector of the catalogue, authorized in the harness: a triage
// can read it.
export const logsOnDatadog = async (api: StackApi, projectId: string): Promise<void> => {
  const datadog = await api.connector('datadog');
  await api.write('PATCH', `/projects/${projectId}`, {
    connectors: { logs: { connectorId: datadog.id } },
  });
};

// The member's schedule of a project turned on earlier, every `everyHours`, its next run a day
// away: a schedule turned on is due at once, and the scheduler's next pass would queue its triage, so
// a spec that changes the schedule starts from one already on, which a change keeps in the future.
export const scheduledEarlier = (projectId: string, everyHours: number): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `INSERT INTO triage_schedules (id, project_id, member_id, enabled, interval_hours, next_run_at, updated_at)
       SELECT $1, id, member_id, true, $2, now() + interval '1 day', now() FROM projects WHERE id = $3
       ON CONFLICT (project_id, member_id)
       DO UPDATE SET enabled = true, interval_hours = $2, next_run_at = now() + interval '1 day', updated_at = now()`,
      [randomUUID(), everyHours, projectId],
    );
  });

// A connector of the stack's person (DEVELOPER) left as never checked — no last check, nothing said
// of it —, whatever an earlier spec tested: what Triage's row says "not checked yet" of.
export const neverChecked = (key: string): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `UPDATE connectors SET status = 'unknown', status_message = NULL, checked_at = NULL
       WHERE key = $1 AND member_id IN (
         SELECT m.id FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = $2
       )`,
      [key, DEVELOPER.email],
    );
  });

// The triages run, in the sidebar while Triage is open.
export const pastTriagesOf = (page: Page) => page.getByRole('navigation', { name: 'Past triages' });
