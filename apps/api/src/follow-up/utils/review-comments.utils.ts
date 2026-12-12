import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { CodeHost } from '../../connectors/code-hosts/code-host.port';
import type {
  PullRequest,
  PullRequestComment,
} from '../../connectors/code-hosts/code-hosts.interface';
import type { FoundPullRequest } from '../../work/pull-request-sync/pull-request-sync.interface';
import { PULL_REQUEST_OPEN } from '../../work/work.constants';
import type { FollowedTicket } from '../../work/work.interface';
import type { ReviewInput } from '../follow-up.interface';
import type { ReviewOutcome } from '../follow-up.types';

// The review listener: which tickets it listens to on a repository the watch read, and which new
// comments on their pull request start a review session.
@Injectable()
export class ReviewCommentsUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // The tickets whose pull request is open, on a project enabled, present on its member's machine and
  // with a resolver following its comments (D192), each with its pull request among the open ones: one
  // not among them is merged or declined, and the sync updates its ticket.
  listenedOf(tickets: readonly FollowedTicket[], open: readonly PullRequest[]): FoundPullRequest[] {
    return tickets
      .filter(
        (ticket) =>
          ticket.status === PULL_REQUEST_OPEN &&
          ticket.projectEnabled &&
          ticket.projectPresent &&
          ticket.commentsFollowed,
      )
      .flatMap((ticket) =>
        open
          .filter((pullRequest) => pullRequest.id === ticket.pullRequestId)
          .map((pullRequest) => ({ ticket, pullRequest })),
      );
  }

  // The cursor of the newest comment, in the code host's order of its cursors: none when nothing
  // was written after the newest handled.
  newestOf(host: CodeHost, comments: readonly PullRequestComment[]): string[] {
    return this.optional.listOf(host.newestCursor(comments.map((comment) => comment.cursor)));
  }

  // Of the comments after the ones the resolver evaluated and the ones a session was already started
  // for, those that are reviews. The member's own comments (the PR author, the account of the code
  // host's token) are replies, not reviews: they never start a session, but they count as handled.
  toReview({ comments, developerIds }: ReviewInput): ReviewInput['comments'] {
    return comments.filter((comment) => !comment.authorIds.some((id) => developerIds.includes(id)));
  }

  // What the new comments are: reviews when any is someone else's.
  outcomeOf(reviews: ReviewInput['comments']): ReviewOutcome {
    return reviews.length > 0 ? 'reviews' : 'replies';
  }
}
