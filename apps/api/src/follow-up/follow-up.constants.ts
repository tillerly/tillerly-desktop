import { HOUR_MS, MINUTE_MS } from '../common/common.constants';

// How often the follow-up loops — the review listener and the answer listener — read the code host
// and the tracker: one cadence for both.
export const FOLLOW_UP_LISTEN_MS = 2 * MINUTE_MS;

// The account of the code host's token is read again after this long.
export const ACCOUNT_TTL_MS = HOUR_MS;
