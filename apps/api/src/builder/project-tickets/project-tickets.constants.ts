import { MINUTE_MS } from '../../common/common.constants';
import type { PlanTicketOrigin } from '../../plans/plans.types';

// How long the account of a site's token ("assigned to me") is kept between two reads of the list.
export const ACCOUNT_CACHE_TTL_MS = 10 * MINUTE_MS;

// The origin of the one ticket of a Builder ticket's plan: a plan of it is the Builder's own.
export const BUILDER_PLAN_ORIGIN: PlanTicketOrigin = 'imported';
