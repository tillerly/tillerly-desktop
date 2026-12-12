import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { readingOneByOne } from '../connectors/code-host-stand-in';
import type { PullRequest } from '../../src/connectors/code-hosts/code-hosts.interface';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import { ReviewListenerService } from '../../src/follow-up/review-listener.service';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { CodeHostFailureUtils } from '../../src/work/pull-request-sync/utils/code-host-failure.utils';
import { ReviewCommentsUtils } from '../../src/follow-up/utils/review-comments.utils';
import type { FollowedTicket } from '../../src/work/work.interface';
import { OWNER } from '../tenancy/owner-fixtures';
import { TenantLoopUtils } from '../../src/tenancy/utils/tenant-loop.utils';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { TtlCacheUtils } from '../../src/common/utils/ttl-cache.utils';
import { RepositoryGroupsUtils } from '../../src/connectors/code-hosts/utils/repository-groups.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { BitbucketClient } from '../../src/providers/atlassian/code-host/bitbucket.client';
import { BitbucketMapper } from '../../src/providers/atlassian/code-host/bitbucket.mapper';
import { BitbucketCursorUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-cursor.utils';
import { BitbucketQueryUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-query.utils';
import { BitbucketRefusalUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-refusal.utils';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
// `ReviewListenerService.listen` over stand-ins of its edges, its code host read one repository at
// a time as Bitbucket reads them (`readingOneByOne`): a repository answering 404 and a pull request
// whose comments answer 403 are each logged, and the other's comments still read. Over Bitbucket's
// own adapter, its answers stubbed: the comments start after a bare id the resolver evaluated,
// newer than the cursor a session started for, and the newest cursor is kept; a bare id kept from
// before the cursors reviews none twice and stays; a newer comment is reviewed, its cursor
// replacing it.
//
// Seen failing, as the sync's spec, with a repository's failure not thrown out of the read of
// several. Bitbucket's cursors themselves are bitbucket-cursor.spec.ts's.

const ticket = (facts: Partial<FollowedTicket>): FollowedTicket => ({
  id: 't1',
  owner: OWNER,
  projectId: 'p1',
  key: 'PAY-1',
  slot: 1,
  branch: null,
  pullRequestId: 1,
  headCommit: null,
  status: 'pr_open',
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date(0),
  createdAt: new Date(0),
  updatedAt: new Date(0),
  codeHost: 'bitbucket',
  codeHostRepo: 'ws/a',
  ...facts,
});

const open = (id: number): PullRequest => ({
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

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ReviewListenerService.listen: one failure stops nothing else', () => {
  test('Given a repository and a pull request that fail, when the listener runs, then the comments of the others are still read, and each failure is logged', async () => {
    // given
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const read: number[] = [];
    const tickets = {
      tenantsToReview: () => Promise.resolve([{ tenantId: OWNER.tenantId }]),
      toReview: () =>
        Promise.resolve([
          ticket({ key: 'PAY-1', pullRequestId: 1 }),
          ticket({ key: 'PAY-2', pullRequestId: 2, codeHostRepo: 'ws/b' }),
          ticket({ key: 'PAY-3', pullRequestId: 3, codeHostRepo: 'ws/b' }),
        ]),
    } as unknown as TicketQueriesService;
    const bitbucket: Partial<CodeHost> = {
      connectorKey: 'bitbucket',
      currentAccountIds: () => Promise.resolve([]),
      listOpenPullRequests: (_owner, repo) =>
        repo === 'ws/a'
          ? Promise.reject(new BitbucketError('Bitbucket answered 404', 404))
          : Promise.resolve([open(2), open(3)]),
      listComments: (_owner, { id }) => {
        read.push(id);
        return id === 2
          ? Promise.reject(new BitbucketError('refused (403)', 403))
          : Promise.resolve([]);
      },
      newestCursor: () => null,
    };
    const listener = new ReviewListenerService(
      tickets,
      new CodeHostsService([readingOneByOne(bitbucket)], new RepositoryUrlUtils()),
      {} as RunQueueService,
      new ReviewCommentsUtils(),
      new CodeHostFailureUtils(new ErrorUtils()),
      new OwnerUtils(),
      new TenantLoopUtils(),
      new TtlCacheUtils(),
      new RepositoryGroupsUtils(),
    );

    // when
    await listener.listen();

    // then
    expect(read).toEqual([2, 3]);
    expect(warn.mock.calls).toEqual([
      ['review-listener: ws/a: Bitbucket answered 404'],
      ['review-listener: PAY-2: refused (403)'],
    ]);
  });
});

// Bitbucket itself, its answers stubbed: its cursors are what decides which comments are new.
const bitbucketClient = (): CodeHost =>
  new BitbucketClient(
    {
      forUse: () =>
        Promise.resolve({ name: 'Bitbucket', url: null, headers: { Authorization: 'Basic stub' } }),
    } as unknown as VendorConnections,
    new BitbucketMapper(new BitbucketCursorUtils()),
    new BitbucketRefusalUtils(new JsonUtils()),
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new BitbucketQueryUtils(),
    new BitbucketCursorUtils(),
  );

// A reviewer's comment on Bitbucket.
const reviewerComment = (id: number) => ({
  id,
  content: { raw: `comment ${id}` },
  user: { uuid: '{reviewer}' },
  created_on: `2026-11-${String(id).padStart(2, '0')}T10:00:00Z`,
});

// What Bitbucket answers: the account of the token, the open pull request #1 and its comments — every
// one of them, as if it ignored the query, so that the adapter's own filter is what is proved.
const answeringWith = (commentIds: number[]) => {
  const fetch = vi.fn((input: string | URL | Request) => {
    const url = String(input);
    const body = url.includes('/comments')
      ? { values: commentIds.map(reviewerComment) }
      : url.endsWith('/user')
        ? { uuid: '{developer}' }
        : { values: [{ id: 1, title: 'PAY', state: 'OPEN' }] };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

// The query the comments were asked with, if any.
const commentsQueryOf = (fetch: ReturnType<typeof answeringWith>): string | null => {
  const call = fetch.mock.calls
    .map(([input]) => String(input))
    .find((url) => url.includes('/comments'));
  return call === undefined ? null : new URL(call).searchParams.get('q');
};

// The listener on one followed ticket, what it queues and the cursor it keeps.
const listenTo = async (followed: FollowedTicket) => {
  const enqueueFollowUp = vi.fn(() => Promise.resolve());
  const setReviewCommentCursor = vi.fn(() => Promise.resolve());
  const tickets = {
    tenantsToReview: () => Promise.resolve([{ tenantId: OWNER.tenantId }]),
    toReview: () => Promise.resolve([followed]),
    setReviewCommentCursor,
  } as unknown as TicketQueriesService;
  const listener = new ReviewListenerService(
    tickets,
    new CodeHostsService([bitbucketClient()], new RepositoryUrlUtils()),
    { enqueueFollowUp } as unknown as RunQueueService,
    new ReviewCommentsUtils(),
    new CodeHostFailureUtils(new ErrorUtils()),
    new OwnerUtils(),
    new TenantLoopUtils(),
    new TtlCacheUtils(),
    new RepositoryGroupsUtils(),
  );
  await listener.listen();
  return { enqueueFollowUp, setReviewCommentCursor };
};

describe('ReviewListenerService.listen: the comments after the newest handled, by the code host’s cursors', () => {
  test('Given a bare id the resolver evaluated and an older cursor a session was started for, when the listener runs, then only the comments after the bare id are reviewed, and the newest is kept', async () => {
    // given
    const fetch = answeringWith([11, 12, 13, 14, 15]);

    // when
    const { enqueueFollowUp, setReviewCommentCursor } = await listenTo(
      ticket({ lastCommentSeen: '14', reviewCommentCursor: '2026-11-12T10:00:00Z|12' }),
    );

    // then
    expect(commentsQueryOf(fetch)).toBe('id > 14');
    expect(enqueueFollowUp).toHaveBeenCalledOnce();
    expect(setReviewCommentCursor).toHaveBeenCalledWith(OWNER, 't1', '2026-11-15T10:00:00Z|15');
  });

  test('Given a bare id kept before the cursors (review_comment_id), when the listener runs on the same comments, then none is reviewed twice and the cursor is left as it is', async () => {
    // given
    const fetch = answeringWith([11, 12]);

    // when
    const { enqueueFollowUp, setReviewCommentCursor } = await listenTo(
      ticket({ lastCommentSeen: null, reviewCommentCursor: '12' }),
    );

    // then
    expect(commentsQueryOf(fetch)).toBe('id > 12');
    expect(enqueueFollowUp).not.toHaveBeenCalled();
    expect(setReviewCommentCursor).not.toHaveBeenCalled();
  });

  test('Given a bare id kept before the cursors and a newer comment, when the listener runs, then only the newer is reviewed, and its cursor replaces the bare id', async () => {
    // given
    answeringWith([12, 13]);

    // when
    const { enqueueFollowUp, setReviewCommentCursor } = await listenTo(
      ticket({ lastCommentSeen: 'not a comment', reviewCommentCursor: '12' }),
    );

    // then
    expect(enqueueFollowUp).toHaveBeenCalledOnce();
    expect(setReviewCommentCursor).toHaveBeenCalledWith(OWNER, 't1', '2026-11-13T10:00:00Z|13');
  });
});
