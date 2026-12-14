import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { CLONE_URL } from '@tillerly/runner/protocol/projects/projects.constants';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { GitHubFailureStrategy } from '../../src/providers/github/github-failure.strategy';
import { GitHubClient } from '../../src/providers/github/code-host/github.client';
import { GitHubError } from '../../src/providers/github/code-host/github.errors';
import { GitHubMapper } from '../../src/providers/github/code-host/github.mapper';
import { GitHubCursorUtils } from '../../src/providers/github/code-host/utils/github-cursor.utils';
import { GitHubFailureUtils } from '../../src/providers/github/utils/github-failure.utils';
import { GitHubApiUtils } from '../../src/providers/github/utils/github-api.utils';
import { GitHubQueryUtils } from '../../src/providers/github/code-host/utils/github-query.utils';
import { developer } from '../integration/database';
import { GITHUB_REMOTE } from '../../src/providers/github/github.constants';

// GitHub's code host (D129), read through its GraphQL API with the member's fine-grained token:
// what each query asks, and what is kept of the answer, in the domain's words.
const client = () =>
  new GitHubClient(
    new GitHubApiUtils(
      {
        forUse: () =>
          Promise.resolve({ name: 'GitHub', url: null, headers: { Authorization: 'Bearer stub' } }),
      } as unknown as VendorConnections,
      new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
      new GitHubFailureUtils(new JsonUtils()),
      new VendorFailureSentencesUtils(),
      new GitHubFailureStrategy(),
    ),
    new GitHubMapper(new GitHubCursorUtils()),
    new GitHubQueryUtils(),
    new GitHubCursorUtils(),
    new GitHubFailureUtils(new JsonUtils()),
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
  headRefName: `fix/shop-${number}`,
  baseRefName: 'main',
  headRefOid: 'a'.repeat(40),
  author: { login: 'dev', databaseId: 7 },
  createdAt: '2026-11-10T09:00:00Z',
  updatedAt: '2026-11-10T10:00:00Z',
  mergeCommit: state === 'MERGED' ? { oid: 'b'.repeat(40) } : null,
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
        r0: { pullRequests: { nodes: [pullRequest(1)] } },
        r1: null,
        r2: { pullRequests: { nodes: [] } },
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
          pullRequests: { nodes: [pullRequest(3, 'MERGED'), pullRequest(2, 'CLOSED')] },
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

    const listed = await client().listComments(developer, {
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

    const listed = await client().listComments(developer, {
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

    expect(
      await client().listComments(developer, { repo: 'acme/shop', id: 1, after: '42' }),
    ).toHaveLength(5);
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
