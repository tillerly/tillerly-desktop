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
import { GitLabFailureStrategy } from '../../src/providers/gitlab/gitlab-failure.strategy';
import { GitLabClient } from '../../src/providers/gitlab/code-host/gitlab.client';
import { GitLabError } from '../../src/providers/gitlab/code-host/gitlab.errors';
import { GitLabMapper } from '../../src/providers/gitlab/code-host/gitlab.mapper';
import { GitLabCursorUtils } from '../../src/providers/gitlab/code-host/utils/gitlab-cursor.utils';
import { GitLabReviewUtils } from '../../src/providers/gitlab/code-host/utils/gitlab-review.utils';
import type { VendorConnectionFailures } from '../../src/connectors/vendors/vendors.interface';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { GitLabApiUtils } from '../../src/providers/gitlab/utils/gitlab-api.utils';
import { GitLabFailureUtils } from '../../src/providers/gitlab/utils/gitlab-failure.utils';
import { GitLabAudienceUtils } from '../../src/providers/gitlab/utils/gitlab-audience.utils';
import { GitLabReadsUtils } from '../../src/providers/gitlab/utils/gitlab-reads.utils';
import { developer } from '../integration/database';
import { GITLAB_REMOTE } from '../../src/providers/gitlab/gitlab.constants';

// GitLab's code host (D162), read through its REST API with the member's fine-grained token:
// the address of each call, and what is kept of the answer, in the domain's words.
const apiWith = (connections: object) =>
  new GitLabApiUtils(
    connections as VendorConnections,
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new GitLabFailureUtils(new JsonUtils()),
    new VendorFailureSentencesUtils(),
    new GitLabFailureStrategy(),
  );
const clientOver = (api: GitLabApiUtils) =>
  new GitLabClient(
    api,
    new GitLabMapper(new GitLabCursorUtils(), new GitLabReviewUtils()),
    new GitLabCursorUtils(),
    new GitLabReviewUtils(),
    new GitLabReadsUtils(),
    new HeardCommentsUtils(),
    new VendorAbsenceUtils(),
    new GitLabAudienceUtils(api, new VendorAbsenceUtils()),
  );
const client = () =>
  clientOver(
    apiWith({
      forUse: () =>
        Promise.resolve({ name: 'GitLab', url: null, headers: { Authorization: 'Bearer stub' } }),
    }),
  );

// What GitLab answers one request with: a status and a body.
interface Answer {
  status: number;
  body: object;
  headers: Record<string, string>;
}

const ok = (body: object): Answer => ({ status: 200, body, headers: {} });
// A page of a list, and the page GitLab names after it in its header: empty on the last.
const paged = (body: object, next: string): Answer => ({
  status: 200,
  body,
  headers: { 'x-next-page': next },
});

// GitLab answering each request in turn with one of the answers given, the last one again after them.
const answering = (answers: readonly Answer[]) => {
  const fetch = vi.fn((_url: string, _init: RequestInit) => {
    const answer = answers[Math.min(fetch.mock.calls.length - 1, answers.length - 1)] ?? ok([]);
    return Promise.resolve(
      new Response(JSON.stringify(answer.body), { status: answer.status, headers: answer.headers }),
    );
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const urlOf = (fetch: ReturnType<typeof answering>, call = 0): URL =>
  new URL(String(fetch.mock.calls[call]?.[0]));

// The path GitLab's API was asked, as sent: a project's slug is one encoded segment of it.
const sentPath = (fetch: ReturnType<typeof answering>, call = 0): string =>
  String(fetch.mock.calls[call]?.[0]).split('?')[0] ?? '';

const SHOP = 'https://gitlab.com/api/v4/projects/acme%2Fplatform%2Fshop';

const project = (path: string) => ({
  path_with_namespace: path,
  name: 'Shown On GitLab',
  default_branch: 'main',
  last_activity_at: '2026-11-20T10:00:00Z',
  visibility: 'private',
});

// The same project, seen by anyone.
const publicProject = {
  path_with_namespace: 'acme/platform/shop',
  default_branch: 'main',
  last_activity_at: null,
  visibility: 'public',
};

// The project every merge request goes to, by its id.
const PROJECT_ID = 70;

const mergeRequest = (
  iid: number,
  state = 'opened',
  sourceProjectId: number | null = PROJECT_ID,
) => ({
  iid,
  title: `MR ${iid}`,
  state,
  source_branch: `fix/shop-${iid}`,
  target_branch: 'main',
  source_project_id: sourceProjectId,
  target_project_id: PROJECT_ID,
  author: { id: 7, username: 'dev', name: 'Dev Eloper' },
  created_at: '2026-11-20T09:00:00Z',
  updated_at: '2026-11-20T10:00:00Z',
  merge_commit_sha: null,
  squash_commit_sha: null,
  sha: 'a'.repeat(40),
});

const note = (id: number, body: string) => ({
  id,
  body,
  author: { id: 9, username: 'reviewer', name: 'Re Viewer' },
  created_at: `2026-11-20T10:00:${String(id).padStart(2, '0')}Z`,
  system: false,
  resolvable: false,
  resolved: null,
  position: null,
});

afterEach(() => vi.unstubAllGlobals());

describe('GitLab: the requests', () => {
  test('Given a token, when anything is read, then gitlab.com’s REST API is asked with the token as a bearer', async () => {
    const fetch = answering([ok({ id: 7, username: 'dev' })]);

    expect(await client().currentAccountIds(developer)).toEqual(['7', 'dev']);

    expect(String(fetch.mock.calls[0]?.[0])).toBe('https://gitlab.com/api/v4/user');
    expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({ Authorization: 'Bearer stub' });
  });

  test('Given GitLab refusing the token, when it is read, then the error is a 401, which refuses the credential; a 403 does not', async () => {
    answering([{ status: 401, body: { message: '401 Unauthorized' }, headers: {} }]);

    const error = await client()
      .currentAccountIds(developer)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(GitLabError);
    expect((error as GitLabError).status).toBe(401);
    expect(client().refusedStatuses).toEqual([401]);
  });

  test.each([
    ['a pause to wait', { 'retry-after': '60' }, /after \d{4}-/],
    ['the time of its reset', { 'ratelimit-reset': '1794000000' }, /after 2026-11-06T/],
    ['no header, as its lists of projects answer', {}, /in a minute$/],
    ['a pause no date holds', { 'retry-after': '1e300' }, /in a minute$/],
  ])(
    'Given the rate limit reached (%s), when GitLab is read, then it says to try again after its reset, never that the token is refused',
    async (_case, headers, when) => {
      answering([{ status: 429, body: { message: 'Too Many Requests' }, headers }]);

      const error = (await client()
        .checkAccess(developer, null)
        .catch((caught: unknown) => caught)) as GitLabError;

      expect(error.message).toMatch(/^GitLab's rate limit is reached: try again /);
      expect(error.message).toMatch(when);
      expect(error.status).toBe(429);
      expect(client().refusedStatuses).not.toContain(error.status);
    },
  );

  test('Given a 403, when GitLab is read, then GitLab’s own sentence is said: a permission the token lacks', async () => {
    answering([{ status: 403, body: { message: '403 Forbidden' }, headers: {} }]);

    await expect(client().checkAccess(developer, 'acme/shop')).rejects.toThrow(
      'GitLab refused the request (403): 403 Forbidden',
    );
  });

  test('Given a 403 whose body is no sentence, when GitLab is read, then a missing permission is said', async () => {
    answering([{ status: 403, body: { message: { base: ['nope'] } }, headers: {} }]);

    await expect(client().checkAccess(developer, 'acme/shop')).rejects.toThrow(
      'GitLab refused the request (403): the token lacks a permission',
    );
  });
});

describe('GitLab: a project by its remote and its links', () => {
  test('Given GitLab, when its remotes are asked, then they are gitlab.com’s, a project by a path of any depth (D164)', () => {
    expect(client().remote).toBe(GITLAB_REMOTE);
  });

  test('Given a project in a group of a group, when its addresses are asked, then its clone is over SSH, its pull request is its merge request’s page, and a new one opens from its branch', () => {
    const gitlab = client();

    expect(gitlab.sshCloneUrlOf('acme/platform/shop')).toBe(
      'git@gitlab.com:acme/platform/shop.git',
    );
    expect(gitlab.sshCloneUrlOf('acme/platform/shop')).toMatch(CLONE_URL);
    expect(gitlab.pullRequestUrl({ repo: 'acme/platform/shop', id: 4 })).toBe(
      'https://gitlab.com/acme/platform/shop/-/merge_requests/4',
    );
    expect(gitlab.pullRequestCreateUrl('acme/platform/shop', 'fix/shop-12')).toBe(
      'https://gitlab.com/acme/platform/shop/-/merge_requests/new?merge_request%5Bsource_branch%5D=fix/shop-12',
    );
  });

  test('Given GitLab, when the hosts a confined session never reaches are asked, then they are its git and its API, and never its container registry', () => {
    expect(client().hosts).toEqual(['gitlab.com', 'altssh.gitlab.com']);
    expect(client().ciConfigFiles).toEqual(['.gitlab-ci.yml']);
  });
});

describe('GitLab: the projects and the branches, for an import and a base branch', () => {
  test('Given a search and the cursor of the second page, when the projects are listed, then GitLab is asked for the member’s second page, by the search, the most recently active first; a page not full has no next', async () => {
    const fetch = answering([ok([project('acme/platform/shop')])]);

    const page = await client().listRepositories(developer, { query: 'sh op', cursor: '2' });

    expect(urlOf(fetch).pathname).toBe('/api/v4/projects');
    expect(Object.fromEntries(urlOf(fetch).searchParams)).toEqual({
      membership: 'true',
      simple: 'true',
      order_by: 'last_activity_at',
      sort: 'desc',
      per_page: '50',
      page: '2',
      search: 'sh op',
    });
    expect(page).toEqual({
      repositories: [
        {
          slug: 'acme/platform/shop',
          name: 'shop',
          remoteUrl: 'https://gitlab.com/acme/platform/shop.git',
          mainBranch: 'main',
          updatedOn: '2026-11-20T10:00:00Z',
        },
      ],
      nextCursor: null,
    });
  });

  test('Given a page of projects, when they are listed, then the next cursor is the page GitLab names in its header, and none when it names none, a full page included', async () => {
    const fetch = answering([
      paged(
        Array.from({ length: 50 }, (_, index) => project(`acme/p${index}`)),
        '2',
      ),
      paged(
        Array.from({ length: 50 }, (_, index) => project(`acme/q${index}`)),
        '',
      ),
    ]);

    const first = await client().listRepositories(developer, { query: '', cursor: null });
    const last = await client().listRepositories(developer, { query: '', cursor: '2' });

    expect([first.repositories.length, first.nextCursor]).toEqual([50, '2']);
    expect([last.repositories.length, last.nextCursor]).toEqual([50, null]);
    expect(urlOf(fetch, 1).searchParams.get('page')).toBe('2');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('Given a slug of three segments, when one project is read, then the slug is one encoded segment of the path', async () => {
    const fetch = answering([ok(project('acme/platform/shop'))]);

    expect((await client().getRepository(developer, 'acme/platform/shop')).slug).toBe(
      'acme/platform/shop',
    );
    expect(sentPath(fetch)).toBe(SHOP);
  });

  test('Given branches GitLab lists by name, when they are listed with a search, then they are told the most recently committed first, one with no date last', async () => {
    const fetch = answering([
      ok([
        { name: 'alpha', commit: { committed_date: '2026-11-01T09:00:00Z' } },
        { name: 'beta', commit: null },
        { name: 'main', commit: { committed_date: '2026-11-20T09:00:00Z' } },
      ]),
    ]);

    const page = await client().listBranches(developer, {
      repo: 'acme/platform/shop',
      query: 'a',
      cursor: null,
    });

    expect(sentPath(fetch)).toBe(`${SHOP}/repository/branches`);
    expect(Object.fromEntries(urlOf(fetch).searchParams)).toEqual({ per_page: '100', search: 'a' });
    expect(page).toEqual({
      branches: [
        { name: 'main', committedOn: '2026-11-20T09:00:00Z' },
        { name: 'alpha', committedOn: '2026-11-01T09:00:00Z' },
        { name: 'beta', committedOn: null },
      ],
      nextCursor: null,
    });
  });

  test('Given more branches than a page holds, when the second page is asked, then it starts where the first ended, among the branches read', async () => {
    const branches = Array.from({ length: 70 }, (_, index) => ({
      name: `b${index}`,
      commit: { committed_date: `2026-11-20T09:00:${String(index % 60).padStart(2, '0')}Z` },
    }));
    answering([ok(branches)]);

    const first = await client().listBranches(developer, { repo: 'a/b', query: '', cursor: null });
    const second = await client().listBranches(developer, {
      repo: 'a/b',
      query: '',
      cursor: first.nextCursor,
    });

    expect(first.branches).toHaveLength(50);
    expect(first.nextCursor).toBe('50');
    expect(second.branches).toHaveLength(20);
    expect(second.nextCursor).toBeNull();
  });

  test('Given a branch GitLab has, and one it does not, when each is looked up, then its name is one encoded segment, and only the first exists (D136)', async () => {
    const fetch = answering([
      ok({ name: 'feat/PAY-1', commit: null }),
      { status: 404, body: { message: '404 Branch Not Found' }, headers: {} },
    ]);

    expect(
      await client().branchExists(developer, { repo: 'acme/shop', branch: 'feat/PAY-1' }),
    ).toBe(true);
    expect(await client().branchExists(developer, { repo: 'acme/shop', branch: 'gone' })).toBe(
      false,
    );
    expect(sentPath(fetch)).toBe(
      'https://gitlab.com/api/v4/projects/acme%2Fshop/repository/branches/feat%2FPAY-1',
    );
  });

  test('Given GitLab refusing the read of a branch, when it is looked up, then the refusal is thrown, never taken for "no such branch"', async () => {
    answering([{ status: 403, body: { message: '403 Forbidden' }, headers: {} }]);

    await expect(
      client().branchExists(developer, { repo: 'acme/shop', branch: 'main' }),
    ).rejects.toBeInstanceOf(GitLabError);
  });
});

describe('GitLab: the merge requests, as pull requests', () => {
  test.each([
    ['opened', 'open'],
    ['locked', 'open'],
    ['merged', 'merged'],
    ['closed', 'closed'],
  ])(
    'Given a merge request GitLab calls %s, when it is read, then its state is %s, in the domain’s words',
    async (state, expected) => {
      const fetch = answering([ok(mergeRequest(4, state))]);

      const pullRequest = await client().getPullRequest(developer, {
        repo: 'acme/platform/shop',
        id: 4,
      });

      expect(sentPath(fetch)).toBe(`${SHOP}/merge_requests/4`);
      expect(pullRequest.state).toBe(expected);
      expect(pullRequest).toMatchObject({
        id: 4,
        title: 'MR 4',
        sourceBranch: 'fix/shop-4',
        destinationBranch: 'main',
        author: 'Dev Eloper',
        authorIds: ['7', 'dev'],
        headCommit: 'a'.repeat(40),
      });
    },
  );

  test('Given a state GitLab adds one day, when a merge request is read, then the payload is refused, never taken for a state', async () => {
    answering([ok(mergeRequest(4, 'archived'))]);

    await expect(
      client().getPullRequest(developer, { repo: 'acme/shop', id: 4 }),
    ).rejects.toThrow();
  });

  test('Given merge requests merged in the three ways, when each is read, then its merge commit is the one it landed as: the merge commit, the squashed one, or its head for a fast-forward; an open one has none', async () => {
    const merged = mergeRequest(1, 'merged');
    answering([
      ok({
        iid: 1,
        title: merged.title,
        state: 'merged',
        merge_commit_sha: 'm'.repeat(40),
        squash_commit_sha: 's'.repeat(40),
        sha: merged.sha,
      }),
      ok({
        iid: 2,
        title: merged.title,
        state: 'merged',
        merge_commit_sha: null,
        squash_commit_sha: 's'.repeat(40),
        sha: merged.sha,
      }),
      ok(mergeRequest(3, 'merged')),
      ok(mergeRequest(4, 'opened')),
    ]);
    const read = (id: number) => client().getPullRequest(developer, { repo: 'acme/shop', id });

    expect((await read(1)).mergeCommit).toBe('m'.repeat(40));
    expect((await read(2)).mergeCommit).toBe('s'.repeat(40));
    expect((await read(3)).mergeCommit).toBe('a'.repeat(40));
    expect((await read(4)).mergeCommit).toBeNull();
  });

  test('Given a project, when its open merge requests are read, then the opened ones are asked a page of a hundred at a time, each page the one GitLab named, until it names none — a full last page asks no more', async () => {
    const fetch = answering([
      paged(
        Array.from({ length: 100 }, (_, index) => mergeRequest(index + 1)),
        '2',
      ),
      paged(
        Array.from({ length: 100 }, (_, index) => mergeRequest(index + 101)),
        '',
      ),
    ]);

    const pullRequests = await client().listOpenPullRequests(developer, 'acme/platform/shop');

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sentPath(fetch)).toBe(`${SHOP}/merge_requests`);
    expect(Object.fromEntries(urlOf(fetch, 1).searchParams)).toEqual({
      state: 'opened',
      per_page: '100',
      page: '2',
    });
    expect(pullRequests).toHaveLength(200);
  });

  test('Given GitLab naming a next page after every page, when a list is read whole, then it stops at five pages (GITLAB_MAX_PAGES)', async () => {
    const fetch = answering([paged([mergeRequest(1)], '2')]);

    await client().listOpenPullRequests(developer, 'acme/platform/shop');

    expect(fetch).toHaveBeenCalledTimes(5);
  });

  test('Given three projects of a member, when their open merge requests are read, then each is read in turn, and one GitLab does not show fails alone', async () => {
    answering([
      ok([mergeRequest(1)]),
      { status: 404, body: { message: '404 Project Not Found' }, headers: {} },
      ok([]),
    ]);

    const reads = await client().listOpenPullRequestsOf(developer, [
      'acme/shop',
      'acme/gone',
      'acme/ledger',
    ]);

    expect(reads.map(({ repo, pullRequests }) => [repo, pullRequests.map(({ id }) => id)])).toEqual(
      [
        ['acme/shop', [1]],
        ['acme/gone', []],
        ['acme/ledger', []],
      ],
    );
    expect(reads[0]?.failure).toBeNull();
    expect((reads[1]?.failure as GitLabError).status).toBe(404);
    expect(reads[2]?.failure).toBeNull();
  });

  test.each([
    ['the token refused', 401],
    ['the rate limit reached', 429],
  ])(
    'Given %s on the first of two projects, when their open merge requests are read, then the whole read fails and the second is not asked',
    async (_case, status) => {
      const fetch = answering([{ status, body: { message: 'no' }, headers: {} }]);

      const error = (await client()
        .listOpenPullRequestsOf(developer, ['acme/shop', 'acme/ledger'])
        .catch((caught: unknown) => caught)) as GitLabError;

      expect(error.status).toBe(status);
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );

  test('Given a branch, when its merge requests are read, then those of any state from that branch are asked, the newest first', async () => {
    const fetch = answering([ok([mergeRequest(9, 'merged'), mergeRequest(3, 'closed')])]);

    const pullRequests = await client().listPullRequestsOfBranch(developer, {
      repo: 'acme/platform/shop',
      branch: 'fix/shop-12',
    });

    expect(Object.fromEntries(urlOf(fetch).searchParams)).toEqual({
      state: 'all',
      order_by: 'created_at',
      sort: 'desc',
      per_page: '100',
      page: '1',
      source_branch: 'fix/shop-12',
    });
    expect(pullRequests.map(({ id, state }) => [id, state])).toEqual([
      [9, 'merged'],
      [3, 'closed'],
    ]);
  });

  test('Given merge requests from a fork and from one deleted since, beside the project’s own, when the open ones and a branch’s are read, then only the project’s own are told (D212)', async () => {
    answering([
      ok([mergeRequest(9, 'opened', 71), mergeRequest(8, 'opened', null), mergeRequest(3)]),
    ]);
    const open = await client().listOpenPullRequests(developer, 'acme/shop');
    const ofBranch = await client().listPullRequestsOfBranch(developer, {
      repo: 'acme/shop',
      branch: 'fix/shop-3',
    });

    expect(open.map(({ id }) => id)).toEqual([3]);
    expect(ofBranch.map(({ id }) => id)).toEqual([3]);
  });

  test('Given a page of forks’ merge requests from branches of the same name, when a branch’s are read, then the next page is read on, and the project’s own is found (D212)', async () => {
    const fetch = answering([
      paged([mergeRequest(9, 'opened', 71)], '2'),
      paged([mergeRequest(3)], ''),
    ]);

    const ofBranch = await client().listPullRequestsOfBranch(developer, {
      repo: 'acme/shop',
      branch: 'fix/shop-3',
    });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(ofBranch.map(({ id }) => id)).toEqual([3]);
  });

  test('Given a fork’s open merge request that goes to a branch, and a branch none goes to, when each is asked, then the fork’s is told, and none (D136)', async () => {
    const fetch = answering([ok([mergeRequest(9, 'opened', 71)]), ok([])]);
    const ask = (branch: string) =>
      client().openPullRequestInto(developer, { repo: 'acme/platform/shop', branch });

    expect((await ask('release/2'))?.id).toBe(9);
    expect(await ask('release/3')).toBeNull();
    expect(sentPath(fetch)).toBe(`${SHOP}/merge_requests`);
    expect(Object.fromEntries(urlOf(fetch).searchParams)).toEqual({
      state: 'opened',
      target_branch: 'release/2',
      per_page: '1',
    });
  });

  test('Given an abbreviated hash, when the full one is asked, then the commit is read by it', async () => {
    const fetch = answering([ok({ id: 'f'.repeat(40) })]);

    expect(await client().fullCommitHash(developer, { repo: 'acme/shop', hash: 'ffff' })).toBe(
      'f'.repeat(40),
    );
    expect(sentPath(fetch)).toBe(
      'https://gitlab.com/api/v4/projects/acme%2Fshop/repository/commits/ffff',
    );
  });
});

describe('GitLab: the notes that start a review', () => {
  const systemNote = {
    id: 3,
    body: 'added 1 commit',
    author: { id: 9, username: 'reviewer', name: 'Re Viewer' },
    created_at: '2026-11-20T10:00:03Z',
    system: true,
    resolvable: false,
    resolved: null,
    position: null,
  };
  const resolvedNote = {
    id: 5,
    body: 'done already',
    author: { id: 9, username: 'reviewer', name: 'Re Viewer' },
    created_at: '2026-11-20T10:00:05Z',
    system: false,
    resolvable: true,
    resolved: true,
    position: null,
  };
  const inlineNote = {
    id: 6,
    body: 'rename this',
    author: { id: 9, username: 'reviewer', name: 'Re Viewer' },
    created_at: '2026-11-20T10:00:06Z',
    system: false,
    resolvable: true,
    resolved: false,
    position: { new_path: 'src/shop.ts', old_path: 'src/shop.ts', new_line: 12, old_line: null },
  };
  const discussions = [
    { id: 'd1', individual_note: true, notes: [note(8, 'last')] },
    { id: 'd2', individual_note: true, notes: [systemNote] },
    { id: 'd3', individual_note: false, notes: [resolvedNote] },
    { id: 'd4', individual_note: false, notes: [inlineNote, note(7, 'a reply')] },
    { id: 'd5', individual_note: true, notes: [note(2, 'first')] },
  ];

  test('Given discussions of every kind, when the notes are read, then what GitLab wrote itself and the resolved threads are left out, the others told oldest first, a reply naming the note its thread starts with', async () => {
    const fetch = answering([ok(discussions), ok(project('acme/platform/shop'))]);

    const { comments, newest } = await client().listComments(developer, {
      repo: 'acme/platform/shop',
      id: 4,
      after: null,
    });

    expect(sentPath(fetch)).toBe(`${SHOP}/merge_requests/4/discussions`);
    expect(Object.fromEntries(urlOf(fetch).searchParams)).toEqual({ per_page: '100', page: '1' });
    expect(comments.map(({ id, parentId }) => [id, parentId])).toEqual([
      [2, null],
      [6, null],
      [7, 6],
      [8, null],
    ]);
    expect(newest).toBe('2026-11-20T10:00:08Z|8');
    expect(comments[1]).toEqual({
      id: 6,
      cursor: '2026-11-20T10:00:06Z|6',
      author: 'Re Viewer',
      authorIds: ['9', 'reviewer'],
      createdOn: '2026-11-20T10:00:06Z',
      content: 'rename this',
      inline: { path: 'src/shop.ts', from: null, to: 12 },
      parentId: null,
    });
  });

  test('Given a cursor, when the notes are read, then only those after its id are told; a value that is no cursor reads them all', async () => {
    answering([
      ok(discussions),
      ok(project('acme/shop')),
      ok(discussions),
      ok(project('acme/shop')),
    ]);
    const read = (after: string | null) =>
      client()
        .listComments(developer, { repo: 'acme/shop', id: 4, after })
        .then(({ comments }) => comments.map(({ id }) => id));

    expect(await read('2026-11-20T10:00:06Z|6')).toEqual([7, 8]);
    expect(await read('junk')).toEqual([2, 6, 7, 8]);
  });

  test('Given cursors of several notes, when the newest is asked, then it is the one of the highest id, and none when none is a cursor', () => {
    const gitlab = client();

    expect(
      gitlab.newestCursor(['2026-11-20T10:00:06Z|6', null, '2026-11-21T10:00:00Z|4', 'junk']),
    ).toBe('2026-11-20T10:00:06Z|6');
    expect(gitlab.newestCursor([null, 'junk'])).toBeNull();
  });
});

describe('GitLab: whose notes are heard in a project anyone sees (D212)', () => {
  const MEMBERS = `${SHOP}/members/all`;
  const noteOf = (id: number, author: object | null) => ({
    id,
    body: `note ${id}`,
    author,
    created_at: `2026-11-20T10:00:0${id}Z`,
    system: false,
    resolvable: false,
    resolved: null,
    position: null,
  });
  const notes = (found: readonly object[]) => [{ id: 'd1', individual_note: false, notes: found }];
  const user = (id: number) => ({ id, username: `user-${id}`, name: `User ${id}` });
  const level = (access: number) => ok({ access_level: access });
  const refused = (status: number): Answer => ({ status, body: { message: 'no' }, headers: {} });
  const read = () =>
    client().listComments(developer, { repo: 'acme/platform/shop', id: 4, after: null });

  test('Given a public project, when its notes are read, then those of who pushes to it are told, a reporter’s, a stranger’s and one with no author are not, each author is asked about once, and the newest cursor is the newest read', async () => {
    const fetch = answering([
      ok(
        notes(
          [1, 2, 1, 3, 4].map((id, index) => noteOf(index + 1, user(id))).concat(noteOf(6, null)),
        ),
      ),
      ok(publicProject),
      level(30),
      level(50),
      level(20),
      refused(404),
    ]);

    const { comments, newest } = await read();

    expect(comments.map(({ author }) => author)).toEqual(['User 1', 'User 2', 'User 1']);
    expect(newest).toBe('2026-11-20T10:00:06Z|6');
    expect([2, 3, 4, 5].map((call) => sentPath(fetch, call))).toEqual(
      [1, 2, 3, 4].map((id) => `${MEMBERS}/${id}`),
    );
    expect(fetch).toHaveBeenCalledTimes(6);
  });

  test('Given a token that may not read the members, when a note is read, then the read fails, in GitLab’s words: the note is neither heard nor passed over', async () => {
    answering([ok(notes([noteOf(1, user(1))])), ok(publicProject), refused(403)]);

    await expect(read()).rejects.toThrow('GitLab refused the request (403): no');
  });

  test('Given no new note, when they are read, then neither the project nor a member is asked', async () => {
    const fetch = answering([ok([])]);

    expect(await read()).toEqual({ comments: [], newest: null });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('GitLab: the test of its connection', () => {
  test('Given a project anyone sees, when the token is checked, then its members are read too, and a token that may not is refused', async () => {
    const fetch = answering([ok([]), ok(publicProject), ok([{ access_level: 50 }])]);
    await client().checkAccess(developer, 'acme/platform/shop');
    expect(sentPath(fetch, 2)).toBe(`${SHOP}/members/all`);

    answering([
      ok([]),
      ok(publicProject),
      { status: 403, body: { message: 'insufficient_granular_scope' }, headers: {} },
    ]);
    await expect(client().checkAccess(developer, 'acme/platform/shop')).rejects.toThrow(
      'GitLab refused the request (403): insufficient_granular_scope',
    );
  });

  test('Given a project of the member’s, when the token is checked, then its merge requests are read; with none, the account', async () => {
    const fetch = answering([
      ok([]),
      ok(project('acme/platform/shop')),
      ok({ id: 7, username: 'dev' }),
    ]);

    expect(await client().checkAccess(developer, 'acme/platform/shop')).toBe(
      'Can read the merge requests of acme/platform/shop',
    );
    expect(await client().checkAccess(developer, null)).toBe('The credential works');
    expect(sentPath(fetch)).toBe(`${SHOP}/merge_requests`);
    expect(sentPath(fetch, 2)).toBe('https://gitlab.com/api/v4/user');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test('Given a member with no token, when GitLab is read, then it says where to add one, with no status: the whole read’s failure', async () => {
    const gitlab = clientOver(
      apiWith({
        forUse: (_owner: OwnerRef, _key: string, failures: VendorConnectionFailures) =>
          Promise.reject(failures.noCredential('GitLab')),
      }),
    );

    const error = (await gitlab
      .listOpenPullRequestsOf(developer, ['acme/shop'])
      .catch((caught: unknown) => caught)) as GitLabError;

    expect(error.message).toBe('GitLab has no token: add one on the Connectors page');
    expect(error.status).toBeUndefined();
  });
});
