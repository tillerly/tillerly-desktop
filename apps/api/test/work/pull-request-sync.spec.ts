import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { readingOneByOne } from '../connectors/code-host-stand-in';
import type { PullRequest } from '../../src/connectors/code-hosts/code-hosts.interface';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { PullRequestSyncService } from '../../src/work/pull-request-sync/pull-request-sync.service';
import type { FollowedTicketRepository } from '../../src/work/tickets/followed-ticket.repository';
import { CodeHostFailureUtils } from '../../src/work/pull-request-sync/utils/code-host-failure.utils';
import { PullRequestMatchUtils } from '../../src/work/pull-request-sync/utils/pull-request-match.utils';
import type {
  FollowedTicket,
  PullRequestFacts,
  SyncedTicketRef,
} from '../../src/work/work.interface';
import type { TicketStatus } from '../../src/work/work.types';
import { OWNER } from '../tenancy/owner-fixtures';
import { TenantLoopUtils } from '../../src/tenancy/utils/tenant-loop.utils';
import type { TenantRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { RepositoryGroupsUtils } from '../../src/connectors/code-hosts/utils/repository-groups.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
// `PullRequestSyncService` over stand-ins of its edges, its code host read one repository at a time
// as Bitbucket reads them (`readingOneByOne`): only the organizations with tickets to sync read; a
// repository listed once with each owner's credential, each pull request with its ticket owner's
// (D31); a 404 or a 403 stopping nothing else, no credential ending the tick in silence; a pull
// request opened and merged between two ticks, one of the lifecycle before the claim writing
// nothing, an open one created before the claim taken (D136); `refresh` reading only the ticket's
// own pull request and throwing a code host's failure.
//
// The code host is given to `CodeHostsService` with the real `RepositoryUrlUtils` (D164), as in
// review-listener.spec.ts. Seen failing with a repository's failure not thrown out of the read of
// several.

const ticket = (facts: Partial<FollowedTicket>): FollowedTicket => ({
  id: 't1',
  owner: OWNER,
  projectId: 'p1',
  key: 'PAY-1',
  slot: 1,
  branch: null,
  pullRequestId: null,
  headCommit: null,
  status: 'pr_open',
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date('2026-10-01T10:00:00Z'),
  createdAt: new Date(0),
  updatedAt: new Date(0),
  codeHost: 'bitbucket',
  codeHostRepo: 'ws/a',
  ...facts,
});

const pullRequest = (id: number, facts: Partial<PullRequest> = {}): PullRequest => ({
  id,
  title: 'PAY',
  state: 'merged',
  sourceBranch: null,
  destinationBranch: null,
  author: null,
  authorIds: [],
  createdOn: null,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
  ...facts,
});

const merged = (id: number): PullRequest => pullRequest(id);

// Stand-ins for the edges: the tickets to follow and the statuses written, and a Bitbucket whose
// answers each test states. The rule under test — what a failure stops — is the service's own.
const syncWith = ({
  tickets,
  bitbucket,
  tenants = [{ tenantId: OWNER.tenantId }],
  humanActions = {},
}: {
  tickets: FollowedTicket[];
  bitbucket: Partial<CodeHost>;
  tenants?: TenantRef[];
  humanActions?: Partial<HumanActionsService>;
}) => {
  const written: [string, TicketStatus][] = [];
  const recorded: PullRequestFacts[] = [];
  const readIn: string[] = [];
  const ticketsService = {
    tenantsToSync: () => Promise.resolve(tenants),
    toSync: ({ tenantId }: TenantRef) => {
      readIn.push(tenantId);
      return Promise.resolve(tickets);
    },
    toSyncOfKey: (_tenant: TenantRef, { key }: { key: string }) =>
      Promise.resolve(tickets.filter((candidate) => candidate.key === key)),
    recordPullRequest: (_tenant: unknown, { id }: SyncedTicketRef, facts: PullRequestFacts) => {
      written.push([id, facts.status]);
      recorded.push(facts);
      return Promise.resolve();
    },
  } as unknown as FollowedTicketRepository;
  const service = new PullRequestSyncService(
    ticketsService,
    humanActions as HumanActionsService,
    new CodeHostsService([readingOneByOne(bitbucket, 'bitbucket')], new RepositoryUrlUtils()),
    new CodeHostFailureUtils(new ErrorUtils()),
    new OwnerUtils(),
    new TenantLoopUtils(),
    new PullRequestMatchUtils(),
    new RepositoryGroupsUtils(),
  );
  return { service, written, recorded, readIn };
};

afterEach(() => vi.restoreAllMocks());

describe('PullRequestSyncService.sync: only the organizations with tickets to sync are read', () => {
  test('Given two organizations with tickets to sync, when the sync runs, then the tickets of each are read in it, one after the other; given none, nothing is read', async () => {
    // given
    const two = syncWith({
      tickets: [],
      bitbucket: {},
      tenants: [{ tenantId: 'organization-a' }, { tenantId: 'organization-b' }],
    });
    const none = syncWith({ tickets: [], bitbucket: {}, tenants: [] });

    // when
    await two.service.sync();
    await none.service.sync();

    // then
    expect(two.readIn).toEqual(['organization-a', 'organization-b']);
    expect(none.readIn).toEqual([]);
  });
});

describe("PullRequestSyncService.sync: each ticket read with its owner's credential (D31)", () => {
  test("Given two members' tickets on one repository, when the sync runs, then the repository is listed once with each member's credential, and each pull request read with its ticket owner's", async () => {
    // given
    const teammate = { ...OWNER, memberId: 'member-2' };
    const listed: string[] = [];
    const read: string[] = [];
    const { service, written } = syncWith({
      tickets: [
        ticket({ id: 'mine', key: 'PAY-1', pullRequestId: 1 }),
        ticket({ id: 'theirs', key: 'PAY-2', pullRequestId: 2, owner: teammate }),
      ],
      bitbucket: {
        listOpenPullRequests: (owner, repo) => {
          listed.push(`${owner.memberId} ${repo}`);
          return Promise.resolve([]);
        },
        getPullRequest: (owner, { id }) => {
          read.push(`${owner.memberId} #${id}`);
          return Promise.resolve(merged(id));
        },
      },
    });

    // when
    await service.sync();

    // then
    expect(listed).toEqual(['member-1 ws/a', 'member-2 ws/a']);
    expect(read).toEqual(['member-1 #1', 'member-2 #2']);
    expect(written).toEqual([
      ['mine', 'merged'],
      ['theirs', 'merged'],
    ]);
  });
});

describe('PullRequestSyncService.sync: one failure stops nothing else', () => {
  test('Given a pull request id Bitbucket does not know, when the sync runs, then the other tickets and repositories are still synced, and the failure is logged', async () => {
    // given
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, written } = syncWith({
      tickets: [
        ticket({ id: 'gone', key: 'PAY-1', pullRequestId: 404 }),
        ticket({ id: 'a2', key: 'PAY-2', pullRequestId: 2 }),
        ticket({ id: 'b3', key: 'PAY-3', pullRequestId: 3, codeHostRepo: 'ws/b' }),
      ],
      bitbucket: {
        listOpenPullRequests: () => Promise.resolve([]),
        getPullRequest: (_owner, { id }) =>
          id === 404
            ? Promise.reject(new BitbucketError('Bitbucket answered 404', 404))
            : Promise.resolve(merged(id)),
      },
    });

    // when
    await service.sync();

    // then
    expect(written).toEqual([
      ['a2', 'merged'],
      ['b3', 'merged'],
    ]);
    expect(warn).toHaveBeenCalledWith('pull-request-sync: PAY-1: Bitbucket answered 404');
  });

  test('Given a repository the token may not read, when the sync runs, then the repositories after it are still synced', async () => {
    // given
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, written } = syncWith({
      tickets: [
        ticket({ id: 'a1', pullRequestId: 1 }),
        ticket({ id: 'b2', key: 'PAY-2', pullRequestId: 2, codeHostRepo: 'ws/b' }),
      ],
      bitbucket: {
        listOpenPullRequests: (_owner, repo) =>
          repo === 'ws/a'
            ? Promise.reject(new BitbucketError('refused (403)', 403))
            : Promise.resolve([]),
        getPullRequest: (_owner, { id }) => Promise.resolve(merged(id)),
      },
    });

    // when
    await service.sync();

    // then
    expect(written).toEqual([['b2', 'merged']]);
    expect(warn).toHaveBeenCalledWith('pull-request-sync: ws/a: refused (403)');
  });

  test('Given no Bitbucket credential, when the sync runs, then the tick ends at once, in silence', async () => {
    // given
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const listed: string[] = [];
    const { service, written } = syncWith({
      tickets: [ticket({ pullRequestId: 1 }), ticket({ id: 'b', codeHostRepo: 'ws/b' })],
      bitbucket: {
        listOpenPullRequests: (_owner, repo) => {
          listed.push(repo);
          return Promise.reject(new BitbucketError('Bitbucket has no credential'));
        },
      },
    });

    // when
    await service.sync();

    // then
    expect({ listed, written }).toEqual({ listed: ['ws/a'], written: [] });
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('PullRequestSyncService.sync: a pull request opened and merged between two ticks', () => {
  test("Given a pushed ticket whose branch's pull request was opened and merged since it was claimed, when the sync runs, then the ticket is merged, with that pull request", async () => {
    // given
    const asked: string[] = [];
    const { service, recorded } = syncWith({
      tickets: [ticket({ status: 'pushed', branch: 'fix/PAY-1' })],
      bitbucket: {
        listOpenPullRequests: () => Promise.resolve([]),
        listPullRequestsOfBranch: (_owner, { repo, branch }) => {
          asked.push(`${repo} ${branch}`);
          return Promise.resolve([
            pullRequest(7, { sourceBranch: 'fix/PAY-1', createdOn: '2026-10-01T11:00:00Z' }),
          ]);
        },
      },
    });

    // when
    await service.sync();

    // then
    expect(asked).toEqual(['ws/a fix/PAY-1']);
    expect(recorded).toEqual([{ pullRequestId: 7, status: 'merged' }]);
  });

  test('Given a pushed ticket whose branch has only the merged pull request of the lifecycle before its claim, when the sync runs, then nothing is written', async () => {
    // given
    const { service, written } = syncWith({
      tickets: [ticket({ status: 'pushed', branch: 'fix/PAY-1' })],
      bitbucket: {
        listOpenPullRequests: () => Promise.resolve([]),
        listPullRequestsOfBranch: () =>
          Promise.resolve([
            pullRequest(3, { sourceBranch: 'fix/PAY-1', createdOn: '2026-09-20T09:00:00Z' }),
          ]),
      },
    });

    // when
    await service.sync();

    // then
    expect(written).toEqual([]);
  });

  test('Given a pushed ticket started on an existing branch whose pull request was opened before its claim, when the sync runs, then that open pull request is its own: the ticket is pr_open with it (D136)', async () => {
    // given: the ticket claimed after its branch's pull request was opened
    const { service, recorded } = syncWith({
      tickets: [ticket({ status: 'pushed', branch: 'PAY-1-spike' })],
      bitbucket: {
        listOpenPullRequests: () =>
          Promise.resolve([
            pullRequest(3, {
              state: 'open',
              sourceBranch: 'PAY-1-spike',
              createdOn: '2026-09-20T09:00:00Z',
            }),
          ]),
        listPullRequestsOfBranch: () => Promise.reject(new Error('not asked')),
      },
    });

    // when
    await service.sync();

    // then
    expect(recorded).toEqual([{ pullRequestId: 3, status: 'pr_open' }]);
  });

  test('Given a pushed ticket whose pull request is among the open ones, when the sync runs, then its branch is not asked for', async () => {
    // given
    const opened: string[] = [];
    const { service, recorded } = syncWith({
      tickets: [ticket({ status: 'pushed', branch: 'fix/PAY-1' })],
      bitbucket: {
        listOpenPullRequests: () =>
          Promise.resolve([
            pullRequest(8, {
              state: 'open',
              sourceBranch: 'fix/PAY-1',
              createdOn: '2026-10-01T12:00:00Z',
            }),
          ]),
        listPullRequestsOfBranch: () => Promise.reject(new Error('not asked')),
      },
      humanActions: {
        pullRequestOpened: (_owner, { key }) => {
          opened.push(key);
          return Promise.resolve();
        },
      },
    });

    // when
    await service.sync();

    // then
    expect(recorded).toEqual([{ pullRequestId: 8, status: 'pr_open' }]);
    expect(opened).toEqual(['PAY-1']);
  });
});

describe('PullRequestSyncService.refresh: one ticket, before the Builder lets it go', () => {
  test("Given an open ticket, when it is refreshed, then only its own pull request is read — never the repository's open ones — and its merge is written", async () => {
    // given
    const listed: string[] = [];
    const { service, recorded } = syncWith({
      tickets: [ticket({ key: 'PAY-1', pullRequestId: 5 })],
      bitbucket: {
        listOpenPullRequests: (_owner, repo) => {
          listed.push(repo);
          return Promise.resolve([]);
        },
        getPullRequest: (_owner, { id }) => Promise.resolve(merged(id)),
      },
    });

    // when
    await service.refresh(
      { tenantId: OWNER.tenantId },
      {
        projectId: 'p1',
        key: 'PAY-1',
      },
    );

    // then
    expect(listed).toEqual([]);
    expect(recorded).toEqual([{ pullRequestId: 5, status: 'merged' }]);
  });

  test('Given a code host that fails, when a ticket is refreshed, then the failure is thrown to the caller', async () => {
    // given
    const { service } = syncWith({
      tickets: [ticket({ key: 'PAY-1', pullRequestId: 5 })],
      bitbucket: {
        getPullRequest: () => Promise.reject(new BitbucketError('Bitbucket API not reachable')),
      },
    });

    // when
    const refreshed = service.refresh(
      { tenantId: OWNER.tenantId },
      {
        projectId: 'p1',
        key: 'PAY-1',
      },
    );

    // then
    await expect(refreshed).rejects.toThrow('Bitbucket API not reachable');
  });
});
