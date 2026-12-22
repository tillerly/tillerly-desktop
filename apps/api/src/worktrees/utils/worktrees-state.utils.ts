import { Injectable } from '@nestjs/common';
import type { RunnerAskTimes } from '../../runners/runners.interface';
import { RunnerAnswerUtils } from '../../runners/utils/runner-answer.utils';
import { NO_WORKTREES } from '../worktrees.constants';
import type { WorktreeRemoval, WorktreesState } from '../worktrees.interface';
import type {
  ReportedRemoval,
  RunnerWorktreesBody,
} from '@tillerly/runner/protocol/worktrees/worktrees.types';
import type { WorktreeRemovalView } from '../worktrees.types';

// What the API keeps of a member's worktrees (D84), from one ask or answer to the next. A
// listing answers the listing asked (Refresh); a deletion is answered only by the report of that
// deletion, for that worktree — a listing that arrives meanwhile, at a session's end, says nothing of
// it. The Runner sends its reports one after the other, so the last one is its latest listing.
@Injectable()
export class WorktreesStateUtils {
  constructor(private readonly answers: RunnerAnswerUtils) {}

  // Refresh asked at askedAt.
  asked(state: WorktreesState, askedAt: Date): WorktreesState {
    return this.stateWith(state, this.answers.askedNow(state, askedAt), state.removals);
  }

  // The deletion of a worktree asked at askedAt: one asked before of it is replaced.
  askedToRemove(state: WorktreesState, worktree: string, askedAt: Date): WorktreesState {
    const removals = state.removals
      .filter((removal) => removal.worktree !== worktree)
      .concat({ worktree, askedAt, answeredAt: null, failure: null });
    return this.stateWith(state, state, removals);
  }

  // What a tenant of the person hears of a listing: the tenant whose page asked it — or every
  // tenant, for a listing nobody asked — its whole report; every other tenant its worktrees alone, the
  // listing being the machine's, never the ask or the deletion it answers.
  toldTo(body: RunnerWorktreesBody, tenantId: string): RunnerWorktreesBody {
    return this.tellings[`${body.tenantId === null || body.tenantId === tenantId}`](body);
  }

  private readonly tellings: Record<
    `${boolean}`,
    (body: RunnerWorktreesBody) => RunnerWorktreesBody
  > = {
    true: (body) => body,
    false: (body) => ({
      askedAt: null,
      tenantId: body.tenantId,
      worktrees: body.worktrees,
      failure: body.failure,
      removal: null,
    }),
  };

  // A report of the Runner, at now: another Runner than the one that listed them last (the member
  // paired another one) starts over. Its listing replaces the last one — none kept when it could not
  // list them, and its time is the last one's —; the deletion it answers is forgotten when it
  // succeeded, and kept with why when it failed; a deletion of a worktree no longer listed is over.
  reported(
    state: WorktreesState,
    runnerId: string,
    body: RunnerWorktreesBody,
    now: Date,
  ): WorktreesState {
    const from = state.runnerId === null || state.runnerId === runnerId ? state : NO_WORKTREES;
    const worktrees = body.worktrees ?? from.worktrees;
    const listed = new Set(worktrees.map((worktree) => worktree.id));
    const times = this.answers.answeredNow(from, body.askedAt, now);
    return {
      runnerId,
      askedAt: times.askedAt,
      answeredAskAt: times.answeredAskAt,
      answeredAt: times.answeredAt,
      listedAt: body.worktrees === null ? from.listedAt : now,
      worktrees,
      failure: body.failure,
      removals: from.removals
        .flatMap((removal) => this.answered(removal, body.removal, now))
        .filter((removal) => listed.has(removal.worktree)),
    };
  }

  // Whether the deletion of a worktree asked last is awaited, and why it failed; none when none was
  // asked, or it succeeded. Only its own report answers it: nothing else the Runner sends does.
  removalOf(state: WorktreesState, worktree: string, now: Date): WorktreeRemovalView | null {
    const removal = state.removals.find((each) => each.worktree === worktree);
    return removal
      ? {
          answer: this.answers.answerOf(
            {
              askedAt: removal.askedAt,
              answeredAskAt: removal.answeredAt && removal.askedAt,
              answeredAt: null,
            },
            now,
          ),
          failure: removal.failure,
        }
      : null;
  }

  // A deletion, once the report of one arrived: answered when the report is of it, for this ask or a
  // later one — gone when it succeeded —; as it was otherwise.
  private answered(
    removal: WorktreeRemoval,
    reported: ReportedRemoval | null,
    now: Date,
  ): WorktreeRemoval[] {
    const isOf =
      reported !== null &&
      reported.worktree === removal.worktree &&
      reported.askedAt.getTime() >= removal.askedAt.getTime();
    const answered: WorktreeRemoval = isOf
      ? {
          worktree: removal.worktree,
          askedAt: removal.askedAt,
          answeredAt: now,
          failure: reported.failure,
        }
      : removal;
    return isOf && reported.failure === null ? [] : [answered];
  }

  // The state with these dates of its listing's ask and these deletions, the rest as it was.
  private stateWith(
    state: WorktreesState,
    times: RunnerAskTimes,
    removals: WorktreeRemoval[],
  ): WorktreesState {
    return {
      runnerId: state.runnerId,
      askedAt: times.askedAt,
      answeredAskAt: times.answeredAskAt,
      answeredAt: times.answeredAt,
      listedAt: state.listedAt,
      worktrees: state.worktrees,
      failure: state.failure,
      removals,
    };
  }
}
