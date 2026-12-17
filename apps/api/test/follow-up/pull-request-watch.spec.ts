import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { readingOneByOne } from '../connectors/code-host-stand-in';
import type {
  CommentsRead,
  PullRequest,
  PullRequestComment,
} from '../../src/connectors/code-hosts/code-hosts.interface';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { FollowUpTicket } from '../../src/runs/queue/queue.interface';
import { PullRequestSyncService } from '../../src/work/pull-request-sync/pull-request-sync.service';
import { PullRequestWalkService } from '../../src/work/pull-request-sync/pull-request-walk.service';
import { PullRequestWatchService } from '../../src/follow-up/pull-request-watch.service';
import { ReviewListenerService } from '../../src/follow-up/review-listener.service';
import type { FollowedTicketRepository } from '../../src/work/tickets/followed-ticket.repository';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { VendorFailureUtils } from '../../src/connectors/utils/vendor-failure.utils';
import { PullRequestMatchUtils } from '../../src/work/pull-request-sync/utils/pull-request-match.utils';
import { ReviewCommentsUtils } from '../../src/follow-up/utils/review-comments.utils';
import type {
  FollowedTicket,
  PullRequestFacts,
  SyncedTicketRef,
  TicketRef,
} from '../../src/work/work.interface';
import type { TicketStatus } from '../../src/work/work.types';
import { OWNER } from '../tenancy/owner-fixtures';
import type { OwnerRef, TenantRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { TtlCacheUtils } from '../../src/common/utils/ttl-cache.utils';
import { RepositoryGroupsUtils } from '../../src/connectors/code-hosts/utils/repository-groups.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { BitbucketClient } from '../../src/providers/atlassian/code-host/bitbucket.client';
import { BitbucketMapper } from '../../src/providers/atlassian/code-host/bitbucket.mapper';
import { BitbucketCursorUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-cursor.utils';
import { BitbucketQueryUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-query.utils';
import { BitbucketRefusalUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-refusal.utils';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from '../../src/connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../src/connectors/vendors/utils/vendor-absence.utils';
import { BitbucketFailureStrategy } from '../../src/providers/atlassian/code-host/bitbucket-failure.strategy';

// The pull request watch (D192), whole — its walk, the pull request sync and the review listener —
// over stand-ins of its edges, its code host read one repository at a time as Bitbucket reads them
// (`readingOneByOne`):
// - only the organizations with followed tickets read, one after the other;
// - each owner's open pull requests read once per code host, both steps acting on that one read; each
//   pull request read with its ticket owner's credential (D31);
// - the review listener only on the tickets whose pull request is open, on an enabled, present project
//   with a resolver following its comments;
// - a ticket waiting for its member closed, with what its stopped session asked, once its pull request is
//   merged or declined, and left alone while it is open or once it moved on (D210);
// - a pull request id unknown, a repository refused and a pull request's comments refused each logged
//   and skipped; a credential missing or refused ending its member's share on that code host alone, in
//   silence, from the first read or from a comment's;
// - a pull request opened and merged between two ticks, one of the lifecycle before the claim writing
//   nothing, an open one created before the claim taken (D136); `refresh` reading only the ticket's own
//   pull request and throwing a code host's failure;
// - over Bitbucket's own adapter, its answers stubbed: the comments after the newest handled cursor
//   reviewed, a bare id kept from before the cursors reviewing none twice.
//
// The code host is given to `CodeHostsService` with the real `RepositoryUrlUtils` (D164). Bitbucket's
// cursors themselves are bitbucket-cursor.spec.ts's.

// A followed ticket: open, on an enabled and present project whose comments are followed, but for
// what the test states.
const ticket = (facts: Partial<FollowedTicket>): FollowedTicket => ({
  id: facts.id ?? 't1',
  owner: facts.owner ?? OWNER,
  projectId: 'p1',
  key: facts.key ?? 'PAY-1',
  slot: 1,
  branch: facts.branch ?? null,
  pullRequestId: facts.pullRequestId ?? null,
  headCommit: null,
  status: facts.status ?? 'pr_open',
  lastCommentSeen: facts.lastCommentSeen ?? null,
  reviewCommentCursor: facts.reviewCommentCursor ?? null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date('2026-10-01T10:00:00Z'),
  createdAt: new Date(0),
  updatedAt: new Date(0),
  codeHost: facts.codeHost ?? 'bitbucket',
  codeHostRepo: facts.codeHostRepo ?? 'ws/a',
  projectEnabled: facts.projectEnabled ?? true,
  projectPresent: facts.projectPresent ?? true,
  commentsFollowed: facts.commentsFollowed ?? true,
});

// A pull request: merged, but for what the test states.
const pullRequest = (id: number, facts: Partial<PullRequest> = {}): PullRequest => ({
  id,
  title: 'PAY',
  state: facts.state ?? 'merged',
  sourceBranch: facts.sourceBranch ?? null,
  destinationBranch: null,
  author: null,
  authorIds: [],
  createdOn: facts.createdOn ?? null,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
});

const merged = (id: number): PullRequest => pullRequest(id);
const open = (id: number): PullRequest => pullRequest(id, { state: 'open' });

// A reviewer's comment, as a code host's adapter answers it.
const comment = (id: number): PullRequestComment => ({
  id,
  cursor: `c${id}`,
  author: 'Reviewer',
  authorIds: ['{reviewer}'],
  createdOn: null,
  content: `comment ${id}`,
  inline: null,
  parentId: null,
});

// The comments a code host hears on a pull request, and the newest it read: theirs, unless one it does
// not hear is newer.
const heard = (
  comments: PullRequestComment[],
  newest: string | null = comments.at(-1)?.cursor ?? null,
): CommentsRead => ({ comments, newest });

interface WatchStandIns {
  tickets: FollowedTicket[];
  host: CodeHost;
  // A second code host, for a member with repositories on two.
  otherHost?: CodeHost;
  tenants?: TenantRef[];
  // The organizations whose tickets cannot be read.
  unreadable?: string[];
  // The tickets that moved on since the sync read them: its write matches none of them.
  movedOn?: string[];
  humanActions?: Partial<HumanActionsService>;
}

// The watch whole over stand-ins of its edges: the tickets to follow and what is written of them, the
// sessions queued and a code host whose answers each test states. The rules under test — which read
// happens once, what a failure stops, which tickets are listened to — are the watch's own.
const watchWith = ({
  tickets,
  host,
  otherHost,
  tenants = [{ tenantId: OWNER.tenantId }],
  unreadable = [],
  movedOn = [],
  humanActions = {},
}: WatchStandIns) => {
  const closed: string[] = [];
  const written: [string, TicketStatus][] = [];
  const recorded: PullRequestFacts[] = [];
  const readIn: string[] = [];
  const queued: string[] = [];
  const cursors: string[] = [];
  const repository = {
    openOfKey: (_tenant: TenantRef, { key }: { key: string }) =>
      Promise.resolve(tickets.filter((candidate) => candidate.key === key)),
    recordPullRequest: (_tenant: unknown, { id }: SyncedTicketRef, facts: PullRequestFacts) => {
      written.push([id, facts.status]);
      recorded.push(facts);
      return Promise.resolve(movedOn.includes(id) ? 0 : 1);
    },
  } as unknown as FollowedTicketRepository;
  const queries = {
    tenantsToSync: () => Promise.resolve(tenants),
    toSync: ({ tenantId }: TenantRef) => {
      readIn.push(tenantId);
      return unreadable.includes(tenantId)
        ? Promise.reject(new Error('the database is gone'))
        : Promise.resolve(tickets);
    },
    setReviewCommentCursor: (_owner: OwnerRef, id: string, cursor: string) => {
      cursors.push(`${id} ${cursor}`);
      return Promise.resolve();
    },
  } as unknown as TicketQueriesService;
  const queue = {
    enqueueFollowUp: ({ id }: FollowUpTicket, trigger: string) => {
      queued.push(`${id} ${trigger}`);
      return Promise.resolve({ id: 'run-1', slot: 1 });
    },
  } as unknown as RunQueueService;
  const codeHosts = new CodeHostsService([host].concat(otherHost ?? []), new RepositoryUrlUtils());
  const failures = new VendorFailureUtils(new ErrorUtils());
  const sync = new PullRequestSyncService(
    repository,
    {
      pullRequestOpened: humanActions.pullRequestOpened,
      ticketClosed: (_tenant: TenantRef, { key }: TicketRef) => {
        closed.push(key);
        return Promise.resolve();
      },
    } as unknown as HumanActionsService,
    codeHosts,
    failures,
    new PullRequestMatchUtils(new OptionalUtils()),
    { run: (work) => work() },
  );
  const watch = new PullRequestWatchService(
    queries,
    new PullRequestWalkService(codeHosts, failures, new OwnerUtils(), new RepositoryGroupsUtils()),
    sync,
    new ReviewListenerService(
      queries,
      queue,
      new ReviewCommentsUtils(),
      failures,
      new TtlCacheUtils(),
    ),
    new ErrorUtils(),
  );
  return { watch, sync, written, recorded, closed, readIn, queued, cursors };
};

// A Bitbucket read one repository at a time, from what the test gives it.
const bitbucket = (given: Partial<CodeHost>): CodeHost => hostOf('bitbucket', given);

const hostOf = (connectorKey: string, given: Partial<CodeHost>): CodeHost =>
  readingOneByOne(
    {
      currentAccountIds: given.currentAccountIds ?? (() => Promise.resolve([])),
      listOpenPullRequests: given.listOpenPullRequests,
      listPullRequestsOfBranch: given.listPullRequestsOfBranch,
      getPullRequest: given.getPullRequest,
      listComments: given.listComments,
      newestCursor: given.newestCursor ?? ((cursors) => cursors.filter(Boolean).at(-1) ?? null),
    },
    connectorKey,
  );

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PullRequestWatchService: only the organizations with followed tickets are read', () => {
  test('Given two organizations with followed tickets, when the watch ticks, then the tickets of each are read in it, one after the other; given none, nothing is read', async () => {
    // given
    const two = watchWith({
      tickets: [],
      host: bitbucket({}),
      tenants: [{ tenantId: 'organization-a' }, { tenantId: 'organization-b' }],
    });
    const none = watchWith({ tickets: [], host: bitbucket({}), tenants: [] });

    // when
    await two.watch.watch();
    await none.watch.watch();

    // then
    expect(two.readIn).toEqual(['organization-a', 'organization-b']);
    expect(none.readIn).toEqual([]);
  });
});

describe('PullRequestWatchService: one read of the open pull requests, two steps (D192)', () => {
  test("Given a member's pushed ticket and an open one with a reviewer's comment on two repositories, and a teammate's ticket, when the watch ticks, then each member's open pull requests are read once on the code host, and on that read the pushed ticket opens and a review is queued", async () => {
    // given
    const teammate: OwnerRef = { tenantId: OWNER.tenantId, memberId: 'member-2' };
    const host = bitbucket({
      listOpenPullRequests: (_owner, repo) =>
        Promise.resolve(
          repo === 'ws/a'
            ? [pullRequest(8, { state: 'open', sourceBranch: 'fix/PAY-1' })]
            : [open(9), open(10)],
        ),
      listComments: (_owner, { id }) => Promise.resolve(heard(id === 9 ? [comment(91)] : [])),
      getPullRequest: () => Promise.reject(new Error('not asked: every pull request is open')),
    });
    const reads = vi.spyOn(host, 'listOpenPullRequestsOf');
    const { watch, recorded, queued, cursors } = watchWith({
      host,
      tickets: [
        ticket({ id: 'pushed', key: 'PAY-1', status: 'pushed', branch: 'fix/PAY-1' }),
        ticket({ id: 'reviewed', key: 'PAY-2', pullRequestId: 9, codeHostRepo: 'ws/b' }),
        ticket({
          id: 'theirs',
          key: 'PAY-3',
          pullRequestId: 10,
          codeHostRepo: 'ws/b',
          owner: teammate,
        }),
      ],
      humanActions: { pullRequestOpened: () => Promise.resolve() },
    });

    // when
    await watch.watch();

    // then
    expect(
      reads.mock.calls.map(([owner, repos]) => `${owner.memberId}: ${repos.join(' ')}`),
    ).toEqual(['member-1: ws/a ws/b', 'member-2: ws/b']);
    expect(recorded).toEqual([{ pullRequestId: 8, status: 'pr_open' }]);
    expect(queued).toEqual(['reviewed schedule']);
    expect(cursors).toEqual(['reviewed c91']);
  });

  test("Given two members' tickets on one repository, when the watch ticks, then the repository is listed once with each member's credential, and each pull request read with its ticket owner's (D31)", async () => {
    // given
    const teammate: OwnerRef = { tenantId: OWNER.tenantId, memberId: 'member-2' };
    const listed: string[] = [];
    const read: string[] = [];
    const { watch, written } = watchWith({
      tickets: [
        ticket({ id: 'mine', key: 'PAY-1', pullRequestId: 1 }),
        ticket({ id: 'theirs', key: 'PAY-2', pullRequestId: 2, owner: teammate }),
      ],
      host: bitbucket({
        listOpenPullRequests: (owner, repo) => {
          listed.push(`${owner.memberId} ${repo}`);
          return Promise.resolve([]);
        },
        getPullRequest: (owner, { id }) => {
          read.push(`${owner.memberId} #${id}`);
          return Promise.resolve(merged(id));
        },
      }),
    });

    // when
    await watch.watch();

    // then
    expect(listed).toEqual(['member-1 ws/a', 'member-2 ws/a']);
    expect(read).toEqual(['member-1 #1', 'member-2 #2']);
    expect(written).toEqual([
      ['mine', 'merged'],
      ['theirs', 'merged'],
    ]);
  });
});

describe('PullRequestWatchService: the tickets the review listener listens to', () => {
  test('Given open pull requests of tickets on a disabled project, an absent one, one following no comments, and a pushed ticket, when the watch ticks, then only the followed open ticket has its comments read', async () => {
    // given
    const asked: number[] = [];
    const { watch } = watchWith({
      tickets: [
        ticket({ id: 'followed', key: 'PAY-1', pullRequestId: 1 }),
        ticket({ id: 'disabled', key: 'PAY-2', pullRequestId: 2, projectEnabled: false }),
        ticket({ id: 'absent', key: 'PAY-3', pullRequestId: 3, projectPresent: false }),
        ticket({ id: 'unfollowed', key: 'PAY-4', pullRequestId: 4, commentsFollowed: false }),
        ticket({ id: 'pushed', key: 'PAY-5', status: 'pushed', branch: 'fix/PAY-5' }),
        ticket({ id: 'merged', key: 'PAY-6', pullRequestId: 6 }),
      ],
      host: bitbucket({
        listOpenPullRequests: () => Promise.resolve([open(1), open(2), open(3), open(4), open(5)]),
        listPullRequestsOfBranch: () => Promise.resolve([]),
        getPullRequest: (_owner, { id }) => Promise.resolve(merged(id)),
        listComments: (_owner, { id }) => {
          asked.push(id);
          return Promise.resolve(heard([]));
        },
      }),
    });

    // when
    await watch.watch();

    // then
    expect(asked).toEqual([1]);
  });

  test('Given only a comment the code host’s read does not hear, a stranger’s on a public repository, when the watch ticks, then no review is queued and its cursor is kept, so that it is not read again (D212)', async () => {
    // given
    const { watch, queued, cursors } = watchWith({
      tickets: [ticket({ pullRequestId: 1 })],
      host: bitbucket({
        listOpenPullRequests: () => Promise.resolve([open(1)]),
        listComments: () => Promise.resolve(heard([], 'c7')),
      }),
    });

    // when
    await watch.watch();

    // then
    expect(queued).toEqual([]);
    expect(cursors).toEqual(['t1 c7']);
  });

  test("Given only the member's own replies after the newest handled, when the watch ticks, then no review is queued and their cursor is kept", async () => {
    // given
    const reply: PullRequestComment = {
      id: 5,
      cursor: 'c5',
      author: 'Member',
      authorIds: ['{developer}'],
      createdOn: null,
      content: 'done',
      inline: null,
      parentId: null,
    };
    const { watch, queued, cursors } = watchWith({
      tickets: [ticket({ pullRequestId: 1 })],
      host: bitbucket({
        currentAccountIds: () => Promise.resolve(['{developer}']),
        listOpenPullRequests: () => Promise.resolve([open(1)]),
        listComments: () => Promise.resolve(heard([reply])),
      }),
    });

    // when
    await watch.watch();

    // then
    expect(queued).toEqual([]);
    expect(cursors).toEqual(['t1 c5']);
  });
});

describe('PullRequestWatchService: one failure stops nothing else', () => {
  test('Given a pull request id Bitbucket does not know, a repository the token may not read and a pull request whose comments are refused, when the watch ticks, then the others are still synced and listened to, and each failure is logged with its step', async () => {
    // given
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const read: number[] = [];
    const { watch, written } = watchWith({
      tickets: [
        ticket({ id: 'gone', key: 'PAY-1', pullRequestId: 404, codeHostRepo: 'ws/b' }),
        ticket({ id: 'refused', key: 'PAY-2', pullRequestId: 2, codeHostRepo: 'ws/b' }),
        ticket({ id: 'listened', key: 'PAY-3', pullRequestId: 3, codeHostRepo: 'ws/b' }),
        ticket({ id: 'hidden', key: 'PAY-4', pullRequestId: 4, codeHostRepo: 'ws/a' }),
      ],
      host: bitbucket({
        listOpenPullRequests: (_owner, repo) =>
          repo === 'ws/a'
            ? Promise.reject(new BitbucketError('refused (403)', 403))
            : Promise.resolve([open(2), open(3)]),
        getPullRequest: () => Promise.reject(new BitbucketError('Bitbucket answered 404', 404)),
        listComments: (_owner, { id }) => {
          read.push(id);
          return id === 2
            ? Promise.reject(new BitbucketError('refused (403)', 403))
            : Promise.resolve(heard([]));
        },
      }),
    });

    // when
    await watch.watch();

    // then
    expect(read).toEqual([2, 3]);
    expect(written).toEqual([]);
    expect(warn.mock.calls).toEqual([
      ['pull-request-sync: PAY-1: Bitbucket answered 404'],
      ['review-listener: PAY-2: refused (403)'],
      ['pull-request-watch: ws/a: refused (403)'],
    ]);
  });

  test('Given no Bitbucket credential, when the watch ticks, then their share on it ends at once, in silence', async () => {
    // given
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const listed: string[] = [];
    const { watch, written } = watchWith({
      tickets: [ticket({ pullRequestId: 1 }), ticket({ id: 'b', codeHostRepo: 'ws/b' })],
      host: bitbucket({
        listOpenPullRequests: (_owner, repo) => {
          listed.push(repo);
          return Promise.reject(new BitbucketError('Bitbucket has no credential'));
        },
      }),
    });

    // when
    await watch.watch();

    // then
    expect({ listed, written }).toEqual({ listed: ['ws/a'], written: [] });
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  test.each([
    ['missing', new BitbucketError('Bitbucket has no credential')],
    ['refused', new BitbucketError('Bitbucket refused the credential (401)', 401)],
  ])(
    "Given a member whose Bitbucket credential is %s, when the watch ticks, then their other repositories there are not asked for, and their GitHub's and a teammate's Bitbucket are synced, in silence",
    async (_state, failure) => {
      // given
      const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const teammate: OwnerRef = { tenantId: OWNER.tenantId, memberId: 'member-2' };
      const listed: string[] = [];
      const listing =
        (
          codeHost: string,
          refused: (owner: OwnerRef) => boolean,
        ): CodeHost['listOpenPullRequests'] =>
        (owner, repo) => {
          listed.push(`${owner.memberId} ${codeHost} ${repo}`);
          return refused(owner) ? Promise.reject(failure) : Promise.resolve([]);
        };
      const getPullRequest: CodeHost['getPullRequest'] = (_owner, { id }) =>
        Promise.resolve(merged(id));
      const { watch, written } = watchWith({
        tickets: [
          ticket({ id: 'unread', pullRequestId: 1 }),
          ticket({ id: 'unread-too', pullRequestId: 2, codeHostRepo: 'ws/b' }),
          ticket({ id: 'on-github', pullRequestId: 3, codeHost: 'github' }),
          ticket({ id: 'theirs', pullRequestId: 4, owner: teammate }),
        ],
        host: bitbucket({
          listOpenPullRequests: listing('bitbucket', ({ memberId }) => memberId === OWNER.memberId),
          getPullRequest,
        }),
        otherHost: hostOf('github', {
          listOpenPullRequests: listing('github', () => false),
          getPullRequest,
        }),
      });

      // when
      await watch.watch();

      // then
      expect(listed).toEqual([
        `${OWNER.memberId} bitbucket ws/a`,
        `${OWNER.memberId} github ws/a`,
        'member-2 bitbucket ws/a',
      ]);
      expect(written).toEqual([
        ['on-github', 'merged'],
        ['theirs', 'merged'],
      ]);
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    },
  );

  test("Given a member's code host that stops answering at a pull request's comments, when the watch ticks, then their repositories after it wait for the next tick, and a teammate's are synced", async () => {
    // given
    const teammate: OwnerRef = { tenantId: OWNER.tenantId, memberId: 'member-2' };
    const { watch, written } = watchWith({
      tickets: [
        ticket({ id: 'commented', pullRequestId: 1 }),
        ticket({ id: 'after-it', pullRequestId: 2, codeHostRepo: 'ws/b' }),
        ticket({ id: 'theirs', pullRequestId: 3, owner: teammate, codeHostRepo: 'ws/b' }),
      ],
      host: bitbucket({
        listOpenPullRequests: (_owner, repo) => Promise.resolve(repo === 'ws/a' ? [open(1)] : []),
        getPullRequest: (_owner, { id }) => Promise.resolve(merged(id)),
        listComments: () => Promise.reject(new BitbucketError('Bitbucket API not reachable')),
      }),
    });

    // when
    await watch.watch();

    // then
    expect(written).toEqual([['theirs', 'merged']]);
  });

  test('Given an organization whose tickets cannot be read, when the watch ticks, then it is logged with its id under the watch, and the next organization is still read', async () => {
    // given
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { watch, readIn } = watchWith({
      tickets: [],
      host: bitbucket({}),
      tenants: [{ tenantId: 'organization-a' }, { tenantId: 'organization-b' }],
      unreadable: ['organization-a'],
    });

    // when
    await watch.watch();

    // then
    expect(readIn).toEqual(['organization-a', 'organization-b']);
    expect(error).toHaveBeenCalledWith('pull-request-watch: organization-a: the database is gone');
  });
});

describe('PullRequestWatchService: a pull request opened and merged between two ticks', () => {
  test("Given a pushed ticket whose branch's pull request was opened and merged since it was claimed, when the watch ticks, then the ticket is merged, with that pull request", async () => {
    // given
    const asked: string[] = [];
    const { watch, recorded } = watchWith({
      tickets: [ticket({ status: 'pushed', branch: 'fix/PAY-1' })],
      host: bitbucket({
        listOpenPullRequests: () => Promise.resolve([]),
        listPullRequestsOfBranch: (_owner, { repo, branch }) => {
          asked.push(`${repo} ${branch}`);
          return Promise.resolve([
            pullRequest(7, { sourceBranch: 'fix/PAY-1', createdOn: '2026-10-01T11:00:00Z' }),
          ]);
        },
      }),
    });

    // when
    await watch.watch();

    // then
    expect(asked).toEqual(['ws/a fix/PAY-1']);
    expect(recorded).toEqual([{ pullRequestId: 7, status: 'merged' }]);
  });

  test('Given a pushed ticket whose branch has only the merged pull request of the lifecycle before its claim, when the watch ticks, then nothing is written', async () => {
    // given
    const { watch, written } = watchWith({
      tickets: [ticket({ status: 'pushed', branch: 'fix/PAY-1' })],
      host: bitbucket({
        listOpenPullRequests: () => Promise.resolve([]),
        listPullRequestsOfBranch: () =>
          Promise.resolve([
            pullRequest(3, { sourceBranch: 'fix/PAY-1', createdOn: '2026-09-20T09:00:00Z' }),
          ]),
      }),
    });

    // when
    await watch.watch();

    // then
    expect(written).toEqual([]);
  });

  test('Given a pushed ticket started on an existing branch whose pull request was opened before its claim, when the watch ticks, then that open pull request is its own: the ticket is pr_open with it (D136)', async () => {
    // given: the ticket claimed after its branch's pull request was opened
    const { watch, recorded } = watchWith({
      tickets: [ticket({ status: 'pushed', branch: 'PAY-1-spike' })],
      host: bitbucket({
        listOpenPullRequests: () =>
          Promise.resolve([
            pullRequest(3, {
              state: 'open',
              sourceBranch: 'PAY-1-spike',
              createdOn: '2026-09-20T09:00:00Z',
            }),
          ]),
        listPullRequestsOfBranch: () => Promise.reject(new Error('not asked')),
      }),
      humanActions: { pullRequestOpened: () => Promise.resolve() },
    });

    // when
    await watch.watch();

    // then
    expect(recorded).toEqual([{ pullRequestId: 3, status: 'pr_open' }]);
  });

  test('Given a pushed ticket whose pull request is among the open ones, when the watch ticks, then its branch is not asked for, and its "open the PR" action is done', async () => {
    // given
    const opened: string[] = [];
    const { watch, recorded } = watchWith({
      tickets: [ticket({ status: 'pushed', branch: 'fix/PAY-1' })],
      host: bitbucket({
        listOpenPullRequests: () =>
          Promise.resolve([
            pullRequest(8, {
              state: 'open',
              sourceBranch: 'fix/PAY-1',
              createdOn: '2026-10-01T12:00:00Z',
            }),
          ]),
        listPullRequestsOfBranch: () => Promise.reject(new Error('not asked')),
      }),
      humanActions: {
        pullRequestOpened: (_owner, { key }) => {
          opened.push(key);
          return Promise.resolve();
        },
      },
    });

    // when
    await watch.watch();

    // then
    expect(recorded).toEqual([{ pullRequestId: 8, status: 'pr_open' }]);
    expect(opened).toEqual(['PAY-1']);
  });
});

// A ticket waiting for its member on its open pull request (D210): its questions are on Work.
const waiting = (facts: Partial<FollowedTicket> = {}): FollowedTicket =>
  ticket({ status: 'needs_human', pullRequestId: 5, branch: facts.branch });

describe('A ticket waiting for its member: the end of its pull request is followed, nothing else (D210)', () => {
  test.each([
    { state: 'merged', status: 'merged' },
    { state: 'closed', status: 'declined' },
  ] as const)(
    'Given its pull request $state on the code host, when the watch ticks, then the ticket is $status and what its stopped session asked is done',
    async ({ state, status }) => {
      // given
      const { watch, recorded, closed, queued } = watchWith({
        tickets: [waiting()],
        host: bitbucket({
          listOpenPullRequests: () => Promise.resolve([]),
          getPullRequest: (_owner, { id }) => Promise.resolve(pullRequest(id, { state })),
        }),
      });

      // when
      await watch.watch();

      // then
      expect(recorded).toEqual([{ pullRequestId: 5, status }]);
      expect(closed).toEqual(['PAY-1']);
      expect(queued).toEqual([]);
    },
  );

  test('Given its pull request still open with a new comment, when the watch ticks, then nothing is written, nothing more is read and no review starts', async () => {
    // given
    const asked: string[] = [];
    const { watch, recorded, closed, queued } = watchWith({
      tickets: [waiting()],
      host: bitbucket({
        listOpenPullRequests: () => Promise.resolve([open(5)]),
        getPullRequest: (_owner, { id }) => {
          asked.push(`pull request ${id}`);
          return Promise.resolve(open(id));
        },
        listComments: () => {
          asked.push('comments');
          return Promise.resolve(heard([comment(1)]));
        },
      }),
    });

    // when
    await watch.watch();

    // then
    expect([recorded, closed, queued, asked]).toEqual([[], [], [], []]);
  });

  test('Given a ticket its resolver took up again while the sync read its merge, when the write matches none, then what its session asked is left as it is', async () => {
    // given
    const { watch, closed } = watchWith({
      tickets: [waiting()],
      movedOn: ['t1'],
      host: bitbucket({
        listOpenPullRequests: () => Promise.resolve([]),
        getPullRequest: (_owner, { id }) => Promise.resolve(merged(id)),
      }),
    });

    // when
    await watch.watch();

    // then
    expect(closed).toEqual([]);
  });
});

describe('PullRequestSyncService.refresh: one ticket, before the Builder lets it go', () => {
  test.each(['needs_human', 'in_progress'] as const)(
    'Given a ticket %s with no pull request known, when it is refreshed, then its branch is asked for, and a merge of this lifecycle is written',
    async (status) => {
      // given
      const { sync, recorded } = watchWith({
        tickets: [ticket({ status, branch: 'fix/PAY-1' })],
        host: bitbucket({
          listPullRequestsOfBranch: (_owner, { branch }) =>
            Promise.resolve([
              pullRequest(9, { sourceBranch: branch, createdOn: '2026-10-02T10:00:00Z' }),
            ]),
        }),
      });

      // when
      await sync.refresh({ tenantId: OWNER.tenantId }, { projectId: 'p1', key: 'PAY-1' });

      // then
      expect(recorded).toEqual([{ pullRequestId: 9, status: 'merged' }]);
    },
  );

  test("Given an open ticket, when it is refreshed, then only its own pull request is read — never the repository's open ones — and its merge is written", async () => {
    // given
    const listed: string[] = [];
    const { sync, recorded } = watchWith({
      tickets: [ticket({ key: 'PAY-1', pullRequestId: 5 })],
      host: bitbucket({
        listOpenPullRequests: (_owner, repo) => {
          listed.push(repo);
          return Promise.resolve([]);
        },
        getPullRequest: (_owner, { id }) => Promise.resolve(merged(id)),
      }),
    });

    // when
    await sync.refresh({ tenantId: OWNER.tenantId }, { projectId: 'p1', key: 'PAY-1' });

    // then
    expect(listed).toEqual([]);
    expect(recorded).toEqual([{ pullRequestId: 5, status: 'merged' }]);
  });

  test('Given a code host that fails, when a ticket is refreshed, then the failure is thrown to the caller', async () => {
    // given
    const { sync } = watchWith({
      tickets: [ticket({ key: 'PAY-1', pullRequestId: 5 })],
      host: bitbucket({
        getPullRequest: () => Promise.reject(new BitbucketError('Bitbucket API not reachable')),
      }),
    });

    // when
    const refreshed = sync.refresh({ tenantId: OWNER.tenantId }, { projectId: 'p1', key: 'PAY-1' });

    // then
    await expect(refreshed).rejects.toThrow('Bitbucket API not reachable');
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
    new VendorFailureSentencesUtils(),
    new BitbucketFailureStrategy(),
    new HeardCommentsUtils(),
    new VendorAbsenceUtils(),
  );

// A reviewer's comment on Bitbucket.
const reviewerComment = (id: number) => ({
  id,
  content: { raw: `comment ${id}` },
  user: { uuid: '{reviewer}' },
  created_on: `2026-11-${String(id).padStart(2, '0')}T10:00:00Z`,
});

// The open pull request #1 of ws/a, from a branch of its own.
const ownRepository = { full_name: 'ws/a' };
const openOnBitbucket = {
  id: 1,
  title: 'PAY',
  state: 'OPEN',
  source: { branch: { name: 'fix/PAY-1' }, repository: ownRepository },
  destination: { branch: { name: 'main' }, repository: ownRepository },
};

// What Bitbucket answers: the account of the token, the open pull request #1 and its comments — every
// one of them, as if it ignored the query, so that the adapter's own filter is what is proved.
const answeringWith = (commentIds: number[]) => {
  const answers: [(url: string) => boolean, object][] = [
    [(url) => url.includes('/comments'), { values: commentIds.map(reviewerComment) }],
    [(url) => url.endsWith('/user'), { uuid: '{developer}' }],
    [(url) => url.endsWith('/repositories/ws/a'), { full_name: 'ws/a', is_private: true }],
    [() => true, { values: [openOnBitbucket] }],
  ];
  const fetch = vi.fn((input: string | URL | Request) => {
    const url = String(input);
    const body = answers.find(([matches]) => matches(url))?.[1] ?? {};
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

describe('PullRequestWatchService: the comments after the newest handled, by the code host’s cursors', () => {
  test('Given a bare id the resolver evaluated and an older cursor a session was started for, when the watch ticks, then only the comments after the bare id are reviewed, and the newest is kept', async () => {
    // given
    const fetch = answeringWith([11, 12, 13, 14, 15]);
    const { watch, queued, cursors } = watchWith({
      tickets: [
        ticket({
          pullRequestId: 1,
          lastCommentSeen: '14',
          reviewCommentCursor: '2026-11-12T10:00:00Z|12',
        }),
      ],
      host: bitbucketClient(),
    });

    // when
    await watch.watch();

    // then
    expect(commentsQueryOf(fetch)).toBe('id > 14');
    expect(queued).toEqual(['t1 schedule']);
    expect(cursors).toEqual(['t1 2026-11-15T10:00:00Z|15']);
  });

  test('Given a bare id kept before the cursors (review_comment_id), when the watch ticks on the same comments, then none is reviewed twice and the cursor is left as it is', async () => {
    // given
    const fetch = answeringWith([11, 12]);
    const { watch, queued, cursors } = watchWith({
      tickets: [ticket({ pullRequestId: 1, reviewCommentCursor: '12' })],
      host: bitbucketClient(),
    });

    // when
    await watch.watch();

    // then
    expect(commentsQueryOf(fetch)).toBe('id > 12');
    expect(queued).toEqual([]);
    expect(cursors).toEqual([]);
  });

  test('Given a bare id kept before the cursors and a newer comment, when the watch ticks, then only the newer is reviewed, and its cursor replaces the bare id', async () => {
    // given
    answeringWith([12, 13]);
    const { watch, queued, cursors } = watchWith({
      tickets: [
        ticket({ pullRequestId: 1, lastCommentSeen: 'not a comment', reviewCommentCursor: '12' }),
      ],
      host: bitbucketClient(),
    });

    // when
    await watch.watch();

    // then
    expect(queued).toEqual(['t1 schedule']);
    expect(cursors).toEqual(['t1 2026-11-13T10:00:00Z|13']);
  });
});
