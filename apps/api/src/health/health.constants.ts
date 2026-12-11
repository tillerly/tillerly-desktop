import { SECOND_MS } from '../common/common.constants';
import type { ServiceHealthView, ServiceStatus } from './health.types';

// GET /api/health (D125), called from outside by the monitoring's synthetic check.
export const HEALTH_PATH = 'health';

// How long the database has to answer `SELECT 1`: past it, the service is unavailable. Well under a
// check's own timeout, so that a database too slow to answer reads as down rather than as the check
// failing on its own.
export const DATABASE_ANSWER_TIMEOUT_MS = 2 * SECOND_MS;

export const SERVICE_HEALTH: Record<ServiceStatus, ServiceHealthView> = {
  ok: { status: 'ok' },
  unavailable: { status: 'unavailable' },
};

// The HTTP status of each, which is what a check reads.
export const SERVICE_STATUS_HTTP: Record<ServiceStatus, number> = {
  ok: 200,
  unavailable: 503,
};
