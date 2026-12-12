import type { PullRequestState } from '../../connectors/code-hosts/code-hosts.types';
import type { TicketStatus } from '../work.types';
import type { PullRequestOutcome } from './pull-request-sync.types';

// The pull request watch's name (D192), first in each line of its loop and of its walk.
export const PULL_REQUEST_WATCH = 'pull-request-watch';

// The pull request sync's, first in the line of a ticket it skipped.
export const PULL_REQUEST_SYNC = 'pull-request-sync';

// A pull request still open, in the domain's words.
export const OPEN_PULL_REQUEST_STATE: PullRequestState = 'open';

// What a pull request found open does to its ticket, by the ticket's status: a pushed ticket's
// becomes its pull request, an open one's head is followed.
export const OPEN_PULL_REQUEST_OUTCOMES: Partial<Record<TicketStatus, PullRequestOutcome>> = {
  pushed: 'opened',
  pr_open: 'followed',
};
