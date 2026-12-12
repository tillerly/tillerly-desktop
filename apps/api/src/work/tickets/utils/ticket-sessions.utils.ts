import { Injectable } from '@nestjs/common';
import { ACTIVE_RUN_STATUSES } from '../../../runs/runs.constants';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { FOLLOW_UP_BY_STATUS, RESUMABLE_BY_STATUS } from '../../work.constants';
import type { ResumableFacts } from '../../work.interface';
import type { FollowUpKind } from '../../work.types';

// What a ticket's sessions say: whether one is queued or running, the last that ended, the
// follow-up its status and its head build call for, and what Resume starts on it now; read by the
// Work page, the Builder and the follow-up alike.
@Injectable()
export class TicketSessionsUtils {
  // Whether a session is queued or running on a ticket: one that claimed it, or one following it up.
  hasActiveSession(statuses: readonly RunStatus[]): boolean {
    return statuses.some((status) => ACTIVE_RUN_STATUSES.includes(status));
  }

  // The session that ended last on a ticket; null when none ended.
  lastEndedOf<T extends { finishedAt: Date | null }>(sessions: readonly T[]): T | null {
    return sessions.reduce<T | null>(
      (last, session) =>
        session.finishedAt && (!last?.finishedAt || session.finishedAt > last.finishedAt)
          ? session
          : last,
      null,
    );
  }

  // What a follow-up of the ticket is now (FOLLOW_UP_BY_STATUS): what the run planner prepares, and
  // what the badge of one queued or running says.
  followUpKindOf({
    status,
    headBuild,
  }: Pick<ResumableFacts, 'status' | 'headBuild'>): FollowUpKind {
    return FOLLOW_UP_BY_STATUS[status](headBuild);
  }

  // What Resume starts on a ticket the human may resume, with no session on it; null otherwise.
  resumeAsOf(facts: ResumableFacts): FollowUpKind | null {
    return this.resumableStatus(facts) && !this.hasActiveSession(facts.sessions)
      ? this.followUpKindOf(facts)
      : null;
  }

  resumableStatus({ status }: Pick<ResumableFacts, 'status'>): boolean {
    return RESUMABLE_BY_STATUS[status];
  }
}
