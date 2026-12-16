import { createHmac } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { onE2eDatabase } from '../../stack/database';
import { DEVELOPER, TOKEN_KEY_VARIABLE } from '../../stack/stack.constants';
import type {
  SeededFinishedSession,
  SeededPromptedSession,
  SeededRefusedSession,
  SeededRunningSession,
  SeededSession,
  SeededSessionLog,
  SessionBlock,
} from './support.interface';

// The member's sessions as the specs need them, the stack running no Runner: the queued ones
// cancelled, sessions seeded as their ending would have written them — confined, prompted, refused,
// with a log, finished —, and a ticket's queued follow-up and a session's blocks read.
//
// The member's sessions still queued, which other specs leave waiting for a Runner, cancelled as
// the dashboard's Cancel would end them: a spec reading why the member's sessions wait reads its own.
export const cancelDevelopersQueuedSessions = (): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `UPDATE runs SET status = 'cancelled', finished_at = now(), error = 'Cancelled by an end-to-end test'
        WHERE status = 'queued' AND member_id IN (
          SELECT m.id FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' WHERE u.email = $1)`,
      [DEVELOPER.email],
    );
  });

// A resolver's session of the member that succeeded five minutes ago, confined, with the
// destinations its Runner reported (D133), as the API's ending of it would have written it: the stack
// runs no Runner. An id used again replaces the session of the run before.
export const seedConfinedSession = (session: SeededSession): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM runs WHERE id = $1`, [session.id]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, harness_version, model, sandbox_mode, other_destinations)
       SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'succeeded', now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '5 minutes', 240000, 'claude', $2, 'sonnet', 'confined', $3
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
       WHERE u.email = $4 AND a.type = 'resolver'`,
      [session.id, session.harnessVersion, session.otherDestinations, DEVELOPER.email],
    );
    for (const destination of session.destinations) {
      await client.query(
        `INSERT INTO runs_hosts (run_id, host, port, connections, first_at, last_at, refused)
         VALUES ($1, $2, $3, $4, now() - interval '8 minutes', now() - interval '6 minutes', $5::"DestinationRefusal")`,
        [
          session.id,
          destination.host,
          destination.port,
          destination.connections,
          destination.refused,
        ],
      );
    }
  });

// A resolver's session of the member that succeeded five minutes ago, with the prompt it ran — a
// version of their Custom prompt, the Default prompt, or a first-version Custom prompt — as its start
// wrote it: the stack runs no Runner. An id used again replaces the session of the run before.
export const seedPromptedSession = (session: SeededPromptedSession): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM runs WHERE id = $1`, [session.id]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, model, custom_prompt, prompt_version_id, core_prompt_revision, default_instructions_revision)
       SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'succeeded', now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '5 minutes', 240000, 'claude', 'sonnet', $2, $3, $4, $5
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
       WHERE u.email = $6 AND a.type = 'resolver'`,
      [
        session.id,
        session.firstVersion,
        session.versionId,
        session.coreRevision,
        session.instructionsRevision,
        DEVELOPER.email,
      ],
    );
  });

// A planner's session of the member that failed a minute ago, its Runner having refused its job
// (D137): the error the API writes from the Runner's not_started. An id used again replaces the
// session of the run before.
export const seedRefusedSession = (session: SeededRefusedSession): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM runs WHERE id = $1`, [session.id]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, model, error)
       SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'failed', now() - interval '2 minutes', now() - interval '1 minute', now() - interval '1 minute', 0, 'claude', 'sonnet', $2
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
       WHERE u.email = $3 AND a.type = 'planner'`,
      [session.id, session.error, DEVELOPER.email],
    );
  });

// A resolver's session of the member that succeeded five minutes ago, with the lines of its log,
// one a second from its start: what a Builder ticket's stream reads of the session of its Step. An id
// used again replaces the session of the run before.
export const seedSessionLog = (session: SeededSessionLog): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM runs WHERE id = $1`, [session.id]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, model, cost_usd)
       SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'succeeded', now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '5 minutes', 240000, 'claude', 'sonnet', 0.42
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
       WHERE u.email = $2 AND a.type = 'resolver'`,
      [session.id, DEVELOPER.email],
    );
    for (const [index, line] of session.lines.entries()) {
      await client.query(
        `INSERT INTO run_logs (run_id, seq, at, kind, message)
         VALUES ($1, $2, now() - interval '9 minutes' + $5 * interval '1 second', $3::"LogKind", $4)`,
        [session.id, index + 1, line.kind, line.message, index + 1],
      );
    }
  });

// The follow-up session queued on a ticket — a review, a fix of its build, a resumption —, as the
// stack leaves it with no Runner: its id, to open its page; null when none is queued.
export const queuedFollowUpOf = (key: string): Promise<string | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `SELECT r.id FROM runs r JOIN tickets t ON t.id = r.review_ticket_id
       WHERE t.key = $1 AND r.status = 'queued' ORDER BY r.queued_at DESC LIMIT 1`,
      [key],
    );
    return rows[0]?.id ?? null;
  });

// The RunBlocked the outbox holds for a session, oldest first (D150): each one's code, and whether
// its event carries the reason the session waits with — it never should, since the reason names the
// member and the events are never deleted.
export const blocksOf = (runId: string): Promise<SessionBlock[]> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ code: string; withReason: boolean }>(
      `SELECT payload->'payload'->>'code' AS code,
              position(r.blocked_reason IN payload::text) > 0 AS "withReason"
       FROM domain_events e JOIN runs r ON r.id = e.payload->'payload'->>'runId'
       WHERE e.name = 'RunBlocked' AND r.id = $1
       ORDER BY e.id`,
      [runId],
    );
    return rows.map((row) => ({ code: row.code, withReason: row.withReason }));
  });

// Why a queued session waits once its target is built (D193): its member's Runner, not paired or
// offline, as the API words it (RunnerWaitUtils) — the target's rules come before the Runner's.
export const RUNNER_WAIT =
  /'s machine is not set up yet: see Settings › This machine|machine \(.+\) is offline: open Tillerly Desktop on it/;

// Why a queued session waits once its member paused their sessions (D204), as the API words it.
export const MACHINE_PAUSED = /'s machine is paused: the session starts once it is resumed/;

// The status of a session, as its row holds it.
export const sessionStatusOf = (id: string): Promise<string | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<{ status: string }>(
      `SELECT status FROM runs WHERE id = $1`,
      [id],
    );
    return rows[0]?.status ?? null;
  });

// Why a session on a disabled project waits, as the project's rules word it.
export const disabledProjectWaitOf = (name: string): string =>
  `${name} is disabled: enable it on Settings › Projects, or cancel this run`;

// Why a session waits, read on its own page's notice: the alerts at the top of every page say the same
// words once they are read again (every 15 s), and the words alone would then find both.
export const sessionWaitOf = (page: Page, words: RegExp | string): Locator =>
  page
    .getByRole('alert')
    .filter({ has: page.getByText('Waiting', { exact: true }) })
    .getByText(words);

// How long a queued session's wait takes to follow a change of its project: the scheduler's pass
// (30 s) prepares every queued session again, and the session's page reads it at its next poll.
export const DISPATCH_PASS_MS = 45_000;

// Sessions of the member that succeeded some days ago, each with what it cost: what Outcomes reads
// of the spend, split by the agent of each.
export const seedFinishedSessions = (sessions: SeededFinishedSession[]): Promise<void> =>
  onE2eDatabase(async (client) => {
    for (const session of sessions) {
      await client.query(`DELETE FROM runs WHERE id = $1`, [session.id]);
      await client.query(
        `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, finished_at, duration_ms, harness_key, model, cost_usd)
         SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'succeeded', now() - $3 * interval '1 day' - interval '10 minutes', now() - $3 * interval '1 day' - interval '9 minutes', now() - $3 * interval '1 day', 540000, 'claude', 'sonnet', $4
         FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
         WHERE u.email = $2 AND a.type = $5
         LIMIT 1`,
        [session.id, DEVELOPER.email, session.daysAgo, session.costUsd, session.actorType],
      );
    }
  });

// A resolver's session of the member left running, as an earlier process of the API left it (D194):
// its Runner's hello reports it with its run token, and the API follows it again — its run token's
// hash made with the stack's key, which the workers inherit (global-setup.ts). An id used again
// replaces the session of the run before.
export const seedRunningSession = (session: SeededRunningSession): Promise<void> =>
  onE2eDatabase(async (client) => {
    const key = Buffer.from(process.env[TOKEN_KEY_VARIABLE] ?? '', 'base64');
    await client.query(`DELETE FROM runs WHERE id = $1`, [session.id]);
    await client.query(
      `INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, harness_key, model, run_token_hash)
       SELECT $1, m.tenant_id, m.id, a.id, 1, 'manual', 'running', now() - interval '3 minutes', now() - interval '2 minutes', 'claude', 'sonnet', $2
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization' CROSS JOIN actors a
       WHERE u.email = $3 AND a.type = 'resolver'`,
      [
        session.id,
        createHmac('sha256', key).update(session.runToken).digest('hex'),
        DEVELOPER.email,
      ],
    );
  });
