import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ReviewCommentsUtils } from '../../src/follow-up/utils/review-comments.utils';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import type {
  PullRequest,
  PullRequestComment,
} from '../../src/connectors/code-hosts/code-hosts.interface';
import type { FollowedTicket } from '../../src/work/work.interface';
import { OWNER } from '../tenancy/owner-fixtures';
// `ReviewCommentsUtils`: which tickets the review listener listens to on a repository the watch read
// (`listenedOf`: open, on an enabled and present project following comments, its pull request among
// the open ones, D192); the newest comment's cursor, none when nothing is new (`newestOf`); reviewer
// comments each start a review, in their order, the member's replies, by any of the member's ids,
// none, of a reply and a reviewer comment only the reviewer's, with no id of the member known every
// comment (`toReview`); and what the new comments are (`outcomeOf`).

const reviews = new ReviewCommentsUtils(new OptionalUtils());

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

// A ticket with its pull request #id, open, on a project followed — but for what the test states.
const followed = (id: number, facts: Partial<FollowedTicket> = {}): FollowedTicket => ({
  id: `t${id}`,
  owner: OWNER,
  projectId: 'p1',
  key: `PAY-${id}`,
  slot: 1,
  branch: null,
  pullRequestId: facts.pullRequestId === undefined ? id : facts.pullRequestId,
  headCommit: null,
  status: facts.status ?? 'pr_open',
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date(0),
  createdAt: new Date(0),
  updatedAt: new Date(0),
  codeHost: 'bitbucket',
  codeHostRepo: 'ws/a',
  projectEnabled: facts.projectEnabled ?? true,
  projectPresent: facts.projectPresent ?? true,
  commentsFollowed: facts.commentsFollowed ?? true,
});

const openPullRequest = (id: number): PullRequest => ({
  id,
  title: 'PAY',
  state: 'open',
  sourceBranch: null,
  destinationBranch: null,
  author: null,
  authorIds: [],
  createdOn: null,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
});

describe('ReviewCommentsUtils.listenedOf', () => {
  test('Given tickets on a disabled project, an absent one, one following no comments, a pushed one, one with no pull request and one whose pull request is no longer open, when chosen, then only the followed open ticket is listened to, with its pull request', () => {
    // given
    const tickets = [
      followed(1),
      followed(2, { projectEnabled: false }),
      followed(3, { projectPresent: false }),
      followed(4, { commentsFollowed: false }),
      followed(5, { status: 'pushed' }),
      followed(6, { pullRequestId: null }),
      followed(7),
    ];
    const open = [1, 2, 3, 4, 5, 6].map(openPullRequest);

    // when
    const listened = reviews.listenedOf(tickets, open);

    // then
    expect(listened.map(({ ticket, pullRequest }) => `${ticket.key} #${pullRequest.id}`)).toEqual([
      'PAY-1 #1',
    ]);
  });
});

describe('ReviewCommentsUtils.newestOf and outcomeOf', () => {
  // A code host whose newest cursor is the last one given.
  const host = { newestCursor: (cursors) => cursors.at(-1) ?? null } as Pick<
    CodeHost,
    'newestCursor'
  > as CodeHost;
  const comment = (cursor: string): PullRequestComment => ({
    id: 1,
    cursor,
    author: null,
    authorIds: [],
    createdOn: null,
    content: '',
    inline: null,
    parentId: null,
  });

  test('Given no new comment, when read, then there is no newest cursor; given some, the code host’s newest', () => {
    expect(reviews.newestOf(host, [])).toEqual([]);
    expect(reviews.newestOf(host, [comment('c1'), comment('c2')])).toEqual(['c2']);
  });

  test('Given only the member’s replies, when named, then they are replies; given a reviewer’s comment, reviews', () => {
    expect(reviews.outcomeOf([])).toBe('replies');
    expect(reviews.outcomeOf([reviewer(1)])).toBe('reviews');
  });
});
