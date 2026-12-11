import type { PullRequestState } from '../../connectors/code-hosts/code-hosts.types';
import { MINUTE_MS } from '../../common/common.constants';
import type { TicketStatus } from '../work.types';
import type { PullRequestOutcome } from './pull-request-sync.types';

// How often the pull request sync runs: every 2 minutes, as the listeners, since it stays a poll online
// (no webhooks, D108) and a merge it sees is what unblocks a plan's next ticket on the Builder.
export const PULL_REQUEST_SYNC_MS = 2 * MINUTE_MS;

// A pull request still open, in the domain's words.
export const OPEN_PULL_REQUEST_STATE: PullRequestState = 'open';

// What a pull request found open does to its ticket, by the ticket's status: a pushed ticket's
// becomes its pull request, an open one's head is followed.
export const OPEN_PULL_REQUEST_OUTCOMES: Partial<Record<TicketStatus, PullRequestOutcome>> = {
  pushed: 'opened',
  pr_open: 'followed',
};
