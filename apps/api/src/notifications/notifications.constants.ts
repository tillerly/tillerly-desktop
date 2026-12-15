import { MINUTE_MS } from '../common/common.constants';
import type { ActorType } from '../actors/actors.types';
import type { FoldedBuildState } from '../work/builds/builds.types';
import type { TicketStatus } from '../work/work.types';
import type { NotificationStreamEvent } from './notifications.interface';

// The dashboard's pages a notification opens (its routes): Work, an item of Work, a session.
export const NOTIFICATION_PAGES = { work: '/work', session: '/runs' } as const;

// What the API writes on an app's stream every NOTIFICATION_KEEPALIVE_MS, as on the jobs' stream: a
// proxy closes a stream that says nothing.
export const NOTIFICATION_KEEPALIVE: NotificationStreamEvent = { comment: 'keepalive' };
export const NOTIFICATION_KEEPALIVE_MS = 25_000;

// Live only: an event of the outbox older than this — delivered again after a listener's
// failure, or at the start of the API — is no longer told.
export const NOTIFICATION_FRESH_MS = 10 * MINUTE_MS;

// How many events of the outbox told it remembers, so that one delivered again is not told twice.
export const NOTIFIED_EVENTS_KEPT = 1_000;

// Which builds are told: a failed one (build_failed).
export const BUILD_STATES_TOLD: Readonly<Record<FoldedBuildState, boolean>> = {
  waiting: false,
  running: false,
  passed: false,
  failed: true,
};

// Which statuses of a ticket are told: its pull request opened (pull_request_opened).
export const TICKET_STATUSES_TOLD: Readonly<Record<TicketStatus, boolean>> = {
  in_progress: false,
  pushed: false,
  pr_open: true,
  needs_human: false,
  merged: false,
  declined: false,
  cancelled: false,
};

// Whose failed sessions are told as session_failed: not a resolver's, which asks its member as a
// human action (D159) and is told as one.
export const FAILED_SESSIONS_TOLD: Readonly<Record<ActorType, boolean>> = {
  resolver: false,
  triage: true,
  planner: true,
  publisher: true,
};

// Tillerly Desktop's stream of notifications (D158): GET /api/runner/notifications, its events named
// NOTIFICATION_EVENT, opened with the Runner's token beside the jobs' stream.
export const NOTIFICATION_EVENT = 'notification';

// The longest title a notification carries: the system shows two lines of it.
export const NOTIFICATION_TITLE_MAX = 200;
