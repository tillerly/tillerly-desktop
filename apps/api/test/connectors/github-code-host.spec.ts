import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { CLONE_URL } from '@tillerly/runner/protocol/projects/projects.constants';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from '../../src/connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../src/connectors/vendors/utils/vendor-absence.utils';
import { GitHubFailureStrategy } from '../../src/providers/github/github-failure.strategy';
import { GitHubClient } from '../../src/providers/github/code-host/github.client';
import { GitHubError } from '../../src/providers/github/code-host/github.errors';
import { GitHubMapper } from '../../src/providers/github/code-host/github.mapper';
import { GitHubCursorUtils } from '../../src/providers/github/code-host/utils/github-cursor.utils';
import { GitHubFailureUtils } from '../../src/providers/github/utils/github-failure.utils';
import { GitHubApiUtils } from '../../src/providers/github/utils/github-api.utils';
import { GitHubAudienceUtils } from '../../src/providers/github/utils/github-audience.utils';
import { GitHubQueryUtils } from '../../src/providers/github/code-host/utils/github-query.utils';
import { developer } from '../integration/database';
import { GITHUB_REMOTE } from '../../src/providers/github/github.constants';

// GitHub's code host (D129), read through its GraphQL API with the member's fine-grained token:
// what each query asks, and what is kept of the answer, in the domain's words.
const api = new GitHubApiUtils(
  {
    forUse: () =>
      Promise.resolve({ name: 'GitHub', url: null, headers: { Authorization: 'Bearer stub' } }),
  } as unknown as VendorConnections,
  new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
  new GitHubFailureUtils(new JsonUtils()),
  new VendorFailureSentencesUtils(),
  new GitHubFailureStrategy(),
);
const client = () =>
  new GitHubClient(
    api,
    new GitHubMapper(new GitHubCursorUtils()),
    new GitHubQueryUtils(),
    new GitHubCursorUtils(),
    new GitHubFailureUtils(new JsonUtils()),
    new HeardCommentsUtils(),
    new GitHubAudienceUtils(api, new VendorAbsenceUtils()),
  );

interface SentQuery {
  query: string;
  variables: Record<string, unknown>;
}

// GitHub answering each query in turn with one of the bodies given, the last one again after them.
const answering = (...bodies: object[]) => {
  const fetch = vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(
      new Response(
        JSON.stringify(bodies[Math.min(fetch.mock.calls.length - 1, bodies.length - 1)]),
        {
          status: 200,
        },
      ),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const refusing = (status: number, headers: Record<string, string>, body: object) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status, headers }))),
  );

const sent = (fetch: ReturnType<typeof answering>, call = 0): SentQuery =>
  JSON.parse(String(fetch.mock.calls[call]?.[1].body)) as SentQuery;

const repository = (name: string, updatedAt = '2026-11-10T10:00:00Z') => ({
  nameWithOwner: `acme/${name}`,
  name,
  updatedAt,
  defaultBranchRef: { name: 'main' },
});

const pullRequest = (number: number, state = 'OPEN') => ({
  number,
  title: `PR ${number}`,
  state,
  isCrossRepository: false,
  headRefName: `fix/shop-${number}`,
  baseRefName: 'main',
  headRefOid: 'a'.repeat(40),
  author: { login: 'dev', databaseId: 7 },
  createdAt: '2026-11-10T09:00:00Z',
  updatedAt: '2026-11-10T10:00:00Z',
  mergeCommit: state === 'MERGED' ? { oid: 'b'.repeat(40) } : null,
});

// The same pull request from a fork's branch, and one GitHub does not say the repository of.
const from = (number: number, isCrossRepository: boolean | null) => ({
  number,
  title: `PR ${number}`,
  state: 'OPEN',
  isCrossRepository,
  headRefName: 'fix/shop-3',
  baseRefName: 'main',
  headRefOid: 'c'.repeat(40),
  author: { login: 'stranger', databaseId: 66 },
  createdAt: '2026-11-10T12:00:00Z',
  updatedAt: '2026-11-10T12:00:00Z',
  mergeCommit: null,
});
const ofFork = (number: number) => from(number, true);
const unsaid = (number: number) => from(number, null);

// One page of pull requests, and the cursor of the next one.
const pageOf = (nodes: object[], endCursor: string | null = null) => ({
  nodes,
  pageInfo: { hasNextPage: endCursor !== null, endCursor },
});
// The same page, of one repository's list: a branch's, or its open ones after the first page.
const listPage = (nodes: object[], endCursor: string | null) => ({
  data: { repository: { pullRequests: pageOf(nodes, endCursor) } },
});

afterEach(() => vi.unstubAllGlobals());

describe('GitHub: the requests', () => {
  test('Given a token, when anything is read, then one GraphQL query is posted to api.github.com with the token as a bearer', async () => {
    const fetch = answering({ data: { viewer: { login: 'dev', databaseId: 7 } } });

    expect(await client().currentAccountIds(developer)).toEqual(['7', 'dev']);

    expect(fetch.mock.calls[0]?.[0]).toBe('https://api.github.com/graphql');
    expect(fetch.mock.calls[0]?.[1].method).toBe('POST');
    expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({ Authorization: 'Bearer stub' });
  });

  test('Given GitHub refusing the token, when it is read, then the error is a 401, which refuses the credential; a 403 does not', async () => {
    refusing(401, {}, { message: 'Bad credentials' });

    const error = await client()
      .currentAccountIds(developer)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(GitHubError);
    expect((error as GitHubError).status).toBe(401);
    expect(client().refusedStatuses).toEqual([401]);
  });

  test.each([
    [
      '403 with no request left',
      403,
      { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1794000000' },
    ],
    ['429 with a pause to wait', 429, { 'retry-after': '60' }],
    [
      '403 with a reset no date holds',
      403,
      { 'x-ratelimit-remaining': '0', 'retry-after': '1e300' },
    ],
  ])(
    'Given the rate limit reached (%s), when GitHub is read, then it says to try again after its reset, never that the token is refused',
    async (_case, status, headers) => {
      refusing(status, headers, { message: 'API rate limit exceeded' });

      const error = (await client()
        .checkAccess(developer, null)
        .catch((caught: unknown) => caught)) as GitHubError;

      expect(error.message).toMatch(
        /^GitHub's rate limit is reached: try again (after \d{4}-|in an hour)/,
      );
      expect(error.status).toBe(429);
      expect(client().refusedStatuses).not.toContain(error.status);
    },
  );

  test('Given a 403 that is no rate limit, when GitHub is read, then GitHub’s message is said', async () => {
    refusing(403, { 'x-ratelimit-remaining': '4000' }, { message: 'Resource not accessible' });

    await expect(client().checkAccess(developer, null)).rejects.toThrow(
      'GitHub refused the request (403): Resource not accessible',
    );
  });
});

describe('GitHub: the repositories and the branches, for an import and a base branch', () => {
  test('Given no search, when the repositories are listed, then one page of the token’s is asked from the cursor, the most recently updated first, and GitHub’s next cursor is told', async () => {
    const fetch = answering({
      data: {
        viewer: {
          repositories: {
            nodes: [repository('shop')],
            pageInfo: { hasNextPage: true, endCursor: 'Y3Vyc29y' },
          },
        },
      },
    });

    const page = await client().listRepositories(developer, { query: '', cursor: 'start' });

    expect(sent(fetch).variables).toEqual({ first: 50, after: 'start' });
    expect(sent(fetch).query).toContain('orderBy: { field: UPDATED_AT, direction: DESC }');
    expect(page).toEqual({
      repositories: [
        {
          slug: 'acme/shop',
          name: 'shop',
          remoteUrl: 'https://github.com/acme/shop.git',
          mainBranch: 'main',
          updatedOn: '2026-11-10T10:00:00Z',
        },
      ],
      nextCursor: 'Y3Vyc29y',
    });
  });

  test('Given a search, when the repositories are listed, then pages are read until the last, and only those whose name holds it are kept', async () => {
    const fetch = answering(
      {
        data: {
          viewer: {
            repositories: {
              nodes: [repository('shop'), repository('ledger')],
              pageInfo: { hasNextPage: true, endCursor: 'p2' },
            },
          },
        },
      },
      {
        data: {
          viewer: {
            repositories: {
              nodes: [repository('Shop-admin')],
              pageInfo: { hasNextPage: false, endCursor: null },
            },
          },
        },
      },
    );

    const page = await client().listRepositories(developer, { query: 'SHOP', cursor: null });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sent(fetch, 1).variables).toEqual({ first: 100, after: 'p2' });
    expect(page.repositories.map(({ slug }) => slug)).toEqual(['acme/shop', 'acme/Shop-admin']);
    expect(page.nextCursor).toBeNull();
  });

  test('Given a slug, when one repository is read, then its owner and its name are variables, never written into the query; one GitHub does not show is a 404', async () => {
    const fetch = answering({ data: { repository: repository('shop') } });

    expect((await client().getRepository(developer, 'acme/shop')).slug).toBe('acme/shop');
    expect(sent(fetch).variables).toEqual({ owner: 'acme', name: 'shop' });
    expect(sent(fetch).query).not.toContain('acme');

    answering({
      data: { repository: null },
      errors: [{ type: 'NOT_FOUND', message: 'Could not resolve', path: ['repository'] }],
    });
    const error = (await client()
      .getRepository(developer, 'acme/gone')
      .catch((caught: unknown) => caught)) as GitHubError;
    expect(error.status).toBe(404);
  });

  test('Given a search, when the branches are listed, then GitHub is asked for the branches by their commit’s date, with the search, and the date is kept', async () => {
    const fetch = answering({
      data: {
        repository: {
          refs: {
            nodes: [
              { name: 'master', target: { committedDate: '2026-11-02T09:00:00Z' } },
              { name: 'develop', target: {} },
            ],
            pageInfo: { hasNextPage: false, endCursor: 'x' },
          },
        },
      },
    });

    const page = await client().listBranches(developer, {
      repo: 'acme/shop',
      query: 'ma',
      cursor: null,
    });

    expect(sent(fetch).variables).toEqual({
      owner: 'acme',
      name: 'shop',
      first: 50,
      after: null,
      query: 'ma',
    });
    expect(sent(fetch).query).toContain('refPrefix: "refs/heads/"');
    expect(page).toEqual({
      branches: [
        { name: 'master', committedOn: '2026-11-02T09:00:00Z' },
        { name: 'develop', committedOn: null },
      ],
      nextCursor: null,
    });
  });
});

describe('GitHub: one branch, by its name (D136)', () => {
  test('Given a branch GitHub has, and one it does not, when each is looked up, then its full ref is asked, and only the first exists', async () => {
    const fetch = answering(
      { data: { repository: { ref: { name: 'feat/PAY-1' } } } },
      { data: { repository: { ref: null } } },
    );

    expect(
      await client().branchExists(developer, { repo: 'acme/shop', branch: 'feat/PAY-1' }),
    ).toBe(true);
    expect(await client().branchExists(developer, { repo: 'acme/shop', branch: 'gone' })).toBe(
      false,
    );
    expect(sent(fetch).variables).toEqual({
      owner: 'acme',
      name: 'shop',
      qualifiedName: 'refs/heads/feat/PAY-1',
    });
  });
});

describe('GitHub: the pull requests', () => {
  test('Given three repositories of a member, when their open pull requests are read, then one query reads them all, one alias each; one GitHub does not show fails alone', async () => {
    const fetch = answering({
      data: {
        r0: { pullRequests: pageOf([pullRequest(1)]) },
        r1: null,
        r2: { pullRequests: pageOf([]) },
      },
      errors: [{ type: 'NOT_FOUND', message: 'Could not resolve to a Repository', path: ['r1'] }],
    });

    const reads = await client().listOpenPullRequestsOf(developer, [
      'acme/shop',
      'acme/gone',
      'acme/ledger',
    ]);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sent(fetch).variables).toEqual({
      first: 100,
      o0: 'acme',
      n0: 'shop',
      o1: 'acme',
      n1: 'gone',
      o2: 'acme',
      n2: 'ledger',
    });
    expect(reads.map(({ repo, pullRequests }) => [repo, pullRequests.map(({ id }) => id)])).toEqual(
      [
        ['acme/shop', [1]],
        ['acme/gone', []],
        ['acme/ledger', []],
      ],
    );
    expect(reads[0]?.failure).toBeNull();
    expect((reads[1]?.failure as GitHubError).status).toBe(404);
    expect(reads[2]?.failure).toBeNull();
  });

  test('Given more repositories than one query reads, when their open pull requests are read, then they are read in queries of twenty, in their order', async () => {
    const fetch = answering({ data: {} });
    const repos = Array.from({ length: 25 }, (_, index) => `acme/r${index}`);

    const reads = await client().listOpenPullRequestsOf(developer, repos);

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sent(fetch, 1).variables).toMatchObject({ o0: 'acme', n0: 'r20', n4: 'r24' });
    expect(reads.map(({ repo }) => repo)).toEqual(repos);
  });

  test('Given the rate limit reached in a query, when the open pull requests are read, then the whole read fails, said as the rate limit', async () => {
    answering({
      data: { r0: null },
      errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded', path: ['r0'] }],
    });

    await expect(client().listOpenPullRequestsOf(developer, ['acme/shop'])).rejects.toMatchObject({
      status: 429,
    });
  });

  test('Given a pull request in each of GitHub’s states, when it is read, then it is in the domain’s words: a merged one with its merge commit, its head commit whole', async () => {
    answering({
      data: {
        repository: {
          pullRequests: {
            nodes: [pullRequest(3, 'MERGED'), pullRequest(2, 'CLOSED')],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      },
    });

    const [merged, closed] = await client().listPullRequestsOfBranch(developer, {
      repo: 'acme/shop',
      branch: 'fix/shop-3',
    });

    expect(merged).toEqual({
      id: 3,
      title: 'PR 3',
      state: 'merged',
      sourceBranch: 'fix/shop-3',
      destinationBranch: 'main',
      author: 'dev',
      authorIds: ['7', 'dev'],
      createdOn: '2026-11-10T09:00:00Z',
      updatedOn: '2026-11-10T10:00:00Z',
      mergeCommit: 'b'.repeat(40),
      headCommit: 'a'.repeat(40),
    });
    expect(closed?.state).toBe('closed');
  });

  test('Given a fork’s pull request beside the repository’s own, and one GitHub does not say of, when the open ones are read, then only the repository’s own is told (D212)', async () => {
    const fetch = answering({
      data: {
        r0: { pullRequests: pageOf([ofFork(5), unsaid(6), pullRequest(4)]) },
      },
    });

    const open = await client().listOpenPullRequests(developer, 'acme/shop');

    expect(sent(fetch).query).toContain('isCrossRepository');
    expect(open.map(({ id }) => id)).toEqual([4]);
  });

  test('Given forks’ pull requests filling the first page of a repository’s open ones, when several repositories’ are read, then that one is read on from its cursor, alone, and its own is found (D212)', async () => {
    const fetch = answering(
      {
        data: {
          r0: { pullRequests: pageOf([ofFork(9), ofFork(8)], 'p2') },
          r1: { pullRequests: pageOf([pullRequest(1)]) },
        },
      },
      listPage([pullRequest(3)], null),
    );

    const reads = await client().listOpenPullRequestsOf(developer, ['acme/shop', 'acme/ledger']);

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sent(fetch, 1).query).toContain('states: OPEN');
    expect(sent(fetch, 1).variables).toEqual({
      owner: 'acme',
      name: 'shop',
      first: 100,
      after: 'p2',
    });
    expect(reads.map(({ pullRequests }) => pullRequests.map(({ id }) => id))).toEqual([[3], [1]]);
  });

  test('Given GitHub naming a next page after every page, when the open pull requests are read, then it stops at five pages (GITHUB_OPEN_PAGES)', async () => {
    const fetch = answering(
      { data: { r0: { pullRequests: pageOf([ofFork(9)], 'p2') } } },
      listPage([ofFork(8)], 'again'),
    );

    expect(await client().listOpenPullRequests(developer, 'acme/shop')).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  test('Given a fork’s open pull request that goes to a branch, and a branch none goes to, when each is asked, then the fork’s is told, and none (D136)', async () => {
    const into = (nodes: object[]) => ({ data: { repository: { pullRequests: { nodes } } } });
    const fetch = answering(into([ofFork(9)]), into([]));
    const ask = (branch: string) =>
      client().openPullRequestInto(developer, { repo: 'acme/shop', branch });

    expect((await ask('release/2'))?.id).toBe(9);
    expect(await ask('release/3')).toBeNull();
    expect(sent(fetch).query).toContain('states: OPEN, baseRefName: $branch');
    expect(sent(fetch).variables).toEqual({ owner: 'acme', name: 'shop', branch: 'release/2' });
  });

  test('Given a page of forks’ pull requests from branches of the same name, when a branch’s are read, then the next page is read on, and the repository’s own is found (D212)', async () => {
    const fetch = answering(
      listPage([ofFork(9), ofFork(8)], 'p2'),
      listPage([pullRequest(3)], null),
    );

    const ofBranch = await client().listPullRequestsOfBranch(developer, {
      repo: 'acme/shop',
      branch: 'fix/shop-3',
    });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sent(fetch, 0).variables).toMatchObject({ first: 50, after: null });
    expect(sent(fetch, 1).variables).toMatchObject({ first: 50, after: 'p2' });
    expect(ofBranch.map(({ id }) => id)).toEqual([3]);
  });

  test('Given GitHub naming a next page after every page, when a branch’s pull requests are read, then it stops at ten pages (GITHUB_BRANCH_PAGES)', async () => {
    const fetch = answering(listPage([ofFork(9)], 'again'));

    expect(
      await client().listPullRequestsOfBranch(developer, { repo: 'acme/shop', branch: 'x' }),
    ).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(10);
  });

  test('Given a repository, a branch and a pull request, when their pages are asked, then they are github.com’s: the compare page opens a new one from the branch', () => {
    expect(client().pullRequestUrl({ repo: 'acme/shop', id: 12 })).toBe(
      'https://github.com/acme/shop/pull/12',
    );
    expect(client().pullRequestCreateUrl('acme/shop', '[BRANCH]')).toBe(
      'https://github.com/acme/shop/compare/[BRANCH]?expand=1',
    );
  });
});

describe('GitHub: the comments of a review', () => {
  const author = { login: 'reviewer', databaseId: 9 };
  const comments = {
    data: {
      repository: {
        isPrivate: true,
        pullRequest: {
          comments: {
            nodes: [
              { databaseId: 11, body: 'old', createdAt: '2026-11-10T08:00:00Z', author },
              { databaseId: 12, body: 'new', createdAt: '2026-11-10T11:00:00Z', author },
              {
                databaseId: 13,
                body: 'hidden',
                createdAt: '2026-11-10T11:30:00Z',
                isMinimized: true,
                author,
              },
            ],
          },
          reviews: {
            nodes: [
              { databaseId: 21, body: 'Looks wrong', createdAt: '2026-11-10T10:00:00Z', author },
              { databaseId: 22, body: '', createdAt: '2026-11-10T10:00:00Z', author },
            ],
          },
          reviewThreads: {
            nodes: [
              {
                isResolved: false,
                comments: {
                  nodes: [
                    {
                      databaseId: 31,
                      body: 'rename it',
                      createdAt: '2026-11-10T10:00:00Z',
                      author,
                      path: 'src/a.ts',
                      line: 12,
                      startLine: 10,
                      replyTo: null,
                    },
                    {
                      databaseId: 32,
                      body: 'reply',
                      createdAt: '2026-11-10T12:00:00Z',
                      author: null,
                      path: 'src/a.ts',
                      line: 12,
                      replyTo: { databaseId: 31 },
                    },
                  ],
                },
              },
              {
                isResolved: true,
                comments: {
                  nodes: [
                    { databaseId: 41, body: 'done', createdAt: '2026-11-10T12:00:00Z', author },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  };

  test('Given the three kinds of comments, when those after a cursor are listed, then each kind is read, the hidden ones, a review with no text and a resolved thread dropped, oldest first by time then id', async () => {
    answering(comments);

    const { comments: listed } = await client().listComments(developer, {
      repo: 'acme/shop',
      id: 1,
      after: '2026-11-10T10:00:00Z|21',
    });

    expect(listed.map(({ id, cursor }) => [id, cursor])).toEqual([
      [31, '2026-11-10T10:00:00Z|31'],
      [12, '2026-11-10T11:00:00Z|12'],
      [32, '2026-11-10T12:00:00Z|32'],
    ]);
    expect(listed[0]).toMatchObject({
      author: 'reviewer',
      authorIds: ['9', 'reviewer'],
      content: 'rename it',
      inline: { path: 'src/a.ts', from: 10, to: 12 },
      parentId: null,
    });
    expect(listed[2]).toMatchObject({ author: 'ghost', parentId: 31 });
  });

  test('Given a review drafted before the cursor and submitted after it, when the comments after the cursor are listed, then its text and its comments are, by their publication', async () => {
    answering({
      data: {
        repository: {
          isPrivate: true,
          pullRequest: {
            comments: { nodes: [] },
            reviews: {
              nodes: [
                {
                  databaseId: 51,
                  body: 'See inline',
                  createdAt: '2026-11-10T10:00:00Z',
                  submittedAt: '2026-11-10T10:10:00Z',
                  author,
                },
              ],
            },
            reviewThreads: {
              nodes: [
                {
                  isResolved: false,
                  comments: {
                    nodes: [
                      {
                        databaseId: 52,
                        body: 'rename it',
                        createdAt: '2026-11-10T10:00:00Z',
                        publishedAt: '2026-11-10T10:10:00Z',
                        author,
                        path: 'src/a.ts',
                        line: 3,
                      },
                    ],
                  },
                },
              ],
            },
          },
        },
      },
    });

    const { comments: listed } = await client().listComments(developer, {
      repo: 'acme/shop',
      id: 1,
      after: '2026-11-10T10:05:00Z|12',
    });

    expect(listed.map(({ id, cursor }) => [id, cursor])).toEqual([
      [51, '2026-11-10T10:10:00Z|51'],
      [52, '2026-11-10T10:10:00Z|52'],
    ]);
  });

  test('Given no cursor, or a value that is no cursor of GitHub’s, when the comments are listed, then every one is', async () => {
    answering(comments);

    const read = await client().listComments(developer, { repo: 'acme/shop', id: 1, after: '42' });

    expect(read.comments).toHaveLength(5);
    expect(read.newest).toBe('2026-11-10T12:00:00Z|32');
  });

  test('Given cursors, when the newest is asked, then it is the latest time, then the highest id; one that is no cursor counts as none', () => {
    expect(
      client().newestCursor([
        '2026-11-10T10:00:00Z|99',
        '2026-11-10T11:00:00Z|3',
        '2026-11-10T11:00:00Z|5',
        '12345',
        null,
      ]),
    ).toBe('2026-11-10T11:00:00Z|5');
    expect(client().newestCursor(['12345', null])).toBeNull();
  });
});

describe('GitHub: whose comments are heard on a public repository (D212)', () => {
  // The comments of a pull request, one per author, a minute apart.
  const commentsOf = (isPrivate: boolean | null, authors: readonly object[]) => ({
    data: {
      repository: {
        isPrivate,
        pullRequest: {
          comments: {
            nodes: authors.map((author, index) => ({
              databaseId: index + 1,
              body: `comment ${index + 1}`,
              createdAt: `2026-11-10T10:0${index}:00Z`,
              author,
            })),
          },
          reviews: { nodes: [] },
          reviewThreads: { nodes: [] },
        },
      },
    },
  });
  const user = (login: string, databaseId: number) => ({ __typename: 'User', login, databaseId });

  // GitHub answering the comments, then what each user may do in the repository: a 404 for who it has
  // no answer for, or the status given instead.
  const answeringPermissions = (
    read: object,
    permissions: Readonly<Partial<Record<string, string>>>,
    refused = 404,
  ) => {
    const answerOf = (login: string) => {
      const permission = permissions[login];
      return permission === undefined
        ? { status: refused, body: { message: 'Not Found' } }
        : { status: 200, body: { permission, role_name: permission } };
    };
    const fetch = vi.fn((url: string, _init: RequestInit) => {
      const login = /collaborators\/([^/]+)\/permission$/.exec(url)?.[1];
      const answer = login === undefined ? { status: 200, body: read } : answerOf(login);
      return Promise.resolve(new Response(JSON.stringify(answer.body), { status: answer.status }));
    });
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };
  const read = () => client().listComments(developer, { repo: 'acme/shop', id: 1, after: null });

  test('Given a public repository, when its comments are read, then those of who may write in it and of an installed application are told, a reader’s, a stranger’s and a deleted user’s are not, each author is asked about once, and the newest cursor is the newest read', async () => {
    const maintainer = user('maintainer', 1);
    const fetch = answeringPermissions(
      commentsOf(false, [
        maintainer,
        { __typename: 'Bot', login: 'review-app', databaseId: 2 },
        user('admin', 3),
        maintainer,
        user('reader', 4),
        user('stranger', 5),
      ]),
      { maintainer: 'write', admin: 'admin', reader: 'read' },
    );

    const { comments, newest } = await read();

    expect(comments.map(({ author }) => author)).toEqual([
      'maintainer',
      'review-app',
      'admin',
      'maintainer',
    ]);
    expect(newest).toBe('2026-11-10T10:05:00Z|6');
    expect(fetch.mock.calls.slice(1).map(([url]) => url)).toEqual(
      ['maintainer', 'admin', 'reader', 'stranger'].map(
        (login) => `https://api.github.com/repos/acme/shop/collaborators/${login}/permission`,
      ),
    );
  });

  test('Given an application heard and a stranger who registered its name as their login, when the comments are read, then only the application’s is told, whichever wrote last', async () => {
    const app = { __typename: 'Bot', login: 'review-app', databaseId: 2 };
    const namesake = user('review-app', 66);

    answeringPermissions(commentsOf(false, [namesake, app]), {});
    expect((await read()).comments.map(({ id }) => id)).toEqual([2]);

    answeringPermissions(commentsOf(false, [app, namesake]), {});
    expect((await read()).comments.map(({ id }) => id)).toEqual([1]);
  });

  test('Given a repository GitHub does not say private, when a stranger’s comment is read, then it is taken for public; a private one asks nothing and hears everyone', async () => {
    answeringPermissions(commentsOf(null, [user('stranger', 5)]), {});
    expect(await read()).toEqual({ comments: [], newest: '2026-11-10T10:00:00Z|1' });

    const fetch = answeringPermissions(commentsOf(true, [user('reader', 4)]), {});
    expect((await read()).comments).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('Given GitHub refusing to say what an author may do, when the comments are read, then the read fails: the comment is neither heard nor passed over', async () => {
    answeringPermissions(commentsOf(false, [user('maintainer', 1)]), {}, 403);

    await expect(read()).rejects.toMatchObject({ status: 403 });
  });
});

describe('GitHub: the test of its connection', () => {
  const access = (isPrivate: boolean | null) => ({
    data: {
      viewer: { login: 'dev', databaseId: 7 },
      repository: { isPrivate, pullRequests: { totalCount: 1 } },
    },
  });
  // GitHub answering the repository, then the permission with a status.
  const answeringAccess = (isPrivate: boolean | null, status: number, body: object) => {
    const fetch = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith('/graphql')
          ? new Response(JSON.stringify(access(isPrivate)), { status: 200 })
          : new Response(JSON.stringify(body), { status }),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  test('Given a repository anyone sees, when the token is checked, then what its own account may do there is asked too; of a private one it is not (D212)', async () => {
    const fetch = answeringAccess(false, 200, { permission: 'write' });
    expect(await client().checkAccess(developer, 'acme/shop')).toBe(
      'Can read the pull requests of acme/shop',
    );
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'https://api.github.com/graphql',
      'https://api.github.com/repos/acme/shop/collaborators/dev/permission',
    ]);

    const onPrivate = answeringAccess(true, 200, { permission: 'write' });
    await client().checkAccess(developer, 'acme/shop');
    expect(onPrivate).toHaveBeenCalledTimes(1);
  });

  test.each([
    [403, 'GitHub refused the request (403): Must have push access'],
    [404, 'GitHub answered 404: Must have push access'],
  ])(
    'Given a token GitHub answers %i what a user may do in a repository anyone sees, when it is checked, then the test is refused, in GitHub’s words (D212)',
    async (status, words) => {
      answeringAccess(false, status, { message: 'Must have push access' });

      await expect(client().checkAccess(developer, 'acme/shop')).rejects.toThrow(words);
    },
  );
});

describe('GitHub: its clone, its remote and its hosts', () => {
  test('Given GitHub, when its remotes are asked, then they are github.com’s, a repository by its owner and its name (D164)', () => {
    expect(client().remote).toBe(GITHUB_REMOTE);
  });

  test('Given a slug, when the SSH URL the Runner clones it from is asked, then it is github.com’s, with the machine’s git login (D83)', () => {
    const url = client().sshCloneUrlOf('acme/shop');

    expect(url).toBe('git@github.com:acme/shop.git');
    expect(url).toMatch(CLONE_URL);
  });

  test('Given a confined session, when the hosts it never reaches are asked, then they are those of git, the API and the registry, never the anonymous downloads', () => {
    expect(client().hosts).toEqual([
      'github.com',
      'gist.github.com',
      'api.github.com',
      'ssh.github.com',
      'uploads.github.com',
      'npm.pkg.github.com',
    ]);
    expect(client().hosts.join(' ')).not.toMatch(/codeload|githubusercontent|ghcr/);
  });
});
