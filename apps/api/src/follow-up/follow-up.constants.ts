import { HOUR_MS, MINUTE_MS } from '../common/common.constants';

// How often the pull request watch reads the code host (D192): every 2 minutes, since it stays a poll
// online (no webhooks, D108) and a merge it sees is what unblocks a plan's next ticket on the Builder.
export const PULL_REQUEST_WATCH_MS = 2 * MINUTE_MS;

// How often the answer listener reads the tracker: as often as the watch reads the code host, so
// that an answer on the ticket is followed up as soon as a review comment would be.
export const ANSWER_LISTEN_MS = PULL_REQUEST_WATCH_MS;

// The account of the code host's token is read again after this long.
export const ACCOUNT_TTL_MS = HOUR_MS;

// The review listener's name, first in the line of a ticket it skipped.
export const REVIEW_LISTENER = 'review-listener';

// The answer listener's name, first in each of its lines.
export const ANSWER_LISTENER = 'answer-listener';
