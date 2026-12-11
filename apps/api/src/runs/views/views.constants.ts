import type { ActorType } from '../../actors/actors.types';
import { DAY_MS } from '../../common/common.constants';

// The actor the Triage page lists the sessions of.
export const TRIAGE_ACTOR_TYPE: ActorType = 'triage';

// The lines of a run's log one read answers: at most MAX_LOG_LINES, LOG_PAGE_LINES unless asked.
export const MAX_LOG_LINES = 2_000;
export const LOG_PAGE_LINES = 1_000;

// The windows of the cost totals of Settings › Harness, besides today and ever.
export const COST_WEEK_MS = 7 * DAY_MS;
export const COST_MONTH_MS = 30 * DAY_MS;
