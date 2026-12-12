import { describe, expect, test } from 'vitest';
import { ReviewCommentsUtils } from '../../src/follow-up/utils/review-comments.utils';
// `ReviewCommentsUtils.toReview`: reviewer comments each start a review, in their order; the
// member's replies, by any of the member's ids, start none; of a reply and a reviewer comment, only
// the reviewer's; with no id of the member known, every comment is a review.

const reviews = new ReviewCommentsUtils();

// Which comments come after the newest handled is the code host's (its cursors): the listener's
// spec reads it through Bitbucket's. What is left here is which comments are the member's own.
const reviewer = (id: number) => ({ cursor: `c${id}`, authorIds: ['{reviewer}'] });
const developer = (id: number) => ({ cursor: `c${id}`, authorIds: ['{developer}', 'dev-account'] });

describe('ReviewCommentsUtils.toReview', () => {
  test('Given reviewer comments, when checked, then each starts a review, in their order', () => {
    // when
    const result = reviews.toReview({
      comments: [reviewer(10), reviewer(12)],
      developerIds: ['{developer}'],
    });

    // then
    expect(result).toEqual([reviewer(10), reviewer(12)]);
  });

  test("Given only the member's replies, by any of the member's ids, when checked, then no review starts", () => {
    expect(reviews.toReview({ comments: [developer(15)], developerIds: ['dev-account'] })).toEqual(
      [],
    );
  });

  test('Given a developer reply and a reviewer comment, when checked, then only the reviewer comment starts the review', () => {
    expect(
      reviews.toReview({
        comments: [reviewer(13), developer(14)],
        developerIds: ['{developer}'],
      }),
    ).toEqual([reviewer(13)]);
  });

  test('Given no developer known, when checked, then every comment is a review', () => {
    expect(reviews.toReview({ comments: [developer(16)], developerIds: [] })).toEqual([
      developer(16),
    ]);
  });
});
