import { Injectable } from '@nestjs/common';
import type { TrackerComment } from '../../connectors/trackers/trackers.interface';
import { TicketSessionsUtils } from '../../work/tickets/utils/ticket-sessions.utils';
import type { TicketStatus } from '../../work/work.types';
import type { AnswersQuery, AnswerWindow } from '../follow-up.interface';
import type { AnswersOutcome } from '../follow-up.types';

// The answer listener: whether someone wrote, on its tracker, on a ticket whose pull request is open
// (FOLLOWED_ON_TRACKER; one waiting for a human is answered in Work since D159, its row below kept
// for a table every status has). The resolvers comment with the
// human's own account, so the author cannot tell them apart: what counts is the time. An
// integration (an automation, a bot) answers nothing.
@Injectable()
export class TicketAnswersUtils {
  // Since when a comment is new, by the ticket's status.
  private readonly sinceByStatus: Record<TicketStatus, (window: AnswerWindow) => Date> = {
    needs_human: (window) => this.sinceAsked(window),
    pr_open: (window) => this.sinceLastSession(window),
    in_progress: (window) => this.sinceAsked(window),
    pushed: (window) => this.sinceAsked(window),
    merged: (window) => this.sinceAsked(window),
    declined: (window) => this.sinceAsked(window),
    cancelled: (window) => this.sinceAsked(window),
  };

  constructor(private readonly sessions: TicketSessionsUtils) {}

  sinceOf(window: AnswerWindow): Date {
    return this.sinceByStatus[window.status](window);
  }

  answersAfter({ comments, since }: AnswersQuery): TrackerComment[] {
    return comments.filter(
      (comment) =>
        !comment.fromIntegration && new Date(comment.created).getTime() > since.getTime(),
    );
  }

  // What the answers found do: none new leaves the ticket, any is followed up.
  outcomeOf(answers: readonly TrackerComment[]): AnswersOutcome {
    return answers.length > 0 ? 'answered' : 'none';
  }

  // A ticket waiting for a human: the resolver writes its question before it sets the ticket
  // needs_human, so a comment written after that moment is someone else's, even while the session
  // that asked is still running. From then (its last change, for a ticket waiting from before that
  // was recorded), moved past the end of every session queued after it: such a session read the
  // answers written until then, and one cancelled or failed does not queue another for the same one.
  private sinceAsked({ waitingSince, updatedAt, sessions }: AnswerWindow): Date {
    const asked = waitingSince ?? updatedAt;
    return sessions.reduce(
      (since, { queuedAt, finishedAt }) =>
        finishedAt && queuedAt > asked && finishedAt > since ? finishedAt : since,
      asked,
    );
  }

  // A ticket whose pull request is open (D82): from the end of its last session, which read what was
  // written until then — and wrote its own comments before it ended, so they start nothing. Its last
  // change, for one that no session ended on.
  private sinceLastSession({ updatedAt, sessions }: AnswerWindow): Date {
    return this.sessions.lastEndedOf(sessions)?.finishedAt ?? updatedAt;
  }
}
