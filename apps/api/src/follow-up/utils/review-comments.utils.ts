import { Injectable } from '@nestjs/common';
import type { ReviewInput } from '../follow-up.interface';

// The review listener: which new comments on a ticket's pull request start a review session.
@Injectable()
export class ReviewCommentsUtils {
  // Of the comments after the ones the resolver evaluated and the ones a session was already started
  // for, those that are reviews. The member's own comments (the PR author, the account of the code
  // host's token) are replies, not reviews: they never start a session, but they count as handled.
  toReview({ comments, developerIds }: ReviewInput): ReviewInput['comments'] {
    return comments.filter((comment) => !comment.authorIds.some((id) => developerIds.includes(id)));
  }
}
