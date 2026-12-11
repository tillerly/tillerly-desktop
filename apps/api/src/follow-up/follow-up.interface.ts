import type { CodeHost } from '../connectors/code-hosts/code-host.port';
import type { PullRequest } from '../connectors/code-hosts/code-hosts.interface';
import type { TrackerComment } from '../connectors/trackers/trackers.interface';
import type { FollowedTicket, TicketSession } from '../work/work.interface';
import type { TicketStatus } from '../work/work.types';

interface ReviewComment {
  cursor: string;
  authorIds: string[];
}

// The comments after the newest one handled, as the code host listed them, and who the member is.
export interface ReviewInput {
  comments: ReviewComment[];
  developerIds: string[];
}

// What decides from when a comment on a ticket waiting for a human is an answer.
export interface AnswerWindow {
  status: TicketStatus;
  waitingSince: Date | null;
  updatedAt: Date;
  sessions: Pick<TicketSession, 'queuedAt' | 'finishedAt'>[];
}

export interface AnswersQuery {
  comments: TrackerComment[];
  since: Date;
}

// The open pull requests of a repository a review listens to, on its code host, and the accounts of
// its owner's credential there.
export interface OpenOnRepository {
  host: CodeHost;
  repo: string;
  ownIds: string[];
  open: PullRequest[];
}

export interface ReviewTarget {
  host: CodeHost;
  repo: string;
  ticket: FollowedTicket;
  pullRequest: PullRequest;
  developerIds: string[];
}
