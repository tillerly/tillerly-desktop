import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { CLONE_URL } from '@tillerly/runner/protocol/projects/projects.constants';
import { BitbucketClient } from '../../src/providers/atlassian/code-host/bitbucket.client';
import { BitbucketMapper } from '../../src/providers/atlassian/code-host/bitbucket.mapper';
import { pullRequestSchema } from '../../src/providers/atlassian/code-host/bitbucket.validators';
import { BitbucketCursorUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-cursor.utils';
import { BitbucketQueryUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-query.utils';
import { BitbucketRefusalUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-refusal.utils';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { developer } from '../integration/database';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from '../../src/connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../src/connectors/vendors/utils/vendor-absence.utils';
import { BitbucketFailureStrategy } from '../../src/providers/atlassian/code-host/bitbucket-failure.strategy';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// The repositories a member's Bitbucket credential reads, for an import: the address of each
// call, and what is kept of the answer.
const client = () =>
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

const answering = (body: object) => {
  const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 200 })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

// A stand-in of fetch, with the arguments of each call.
interface AskedFetch {
  mock: { calls: unknown[][] };
}

const urlOf = (fetch: AskedFetch): string => String(fetch.mock.calls[0]?.[0]);

// Its name on Bitbucket is the one shown, with capitals and spaces; its slug is the clone's folder.
const payments = {
  full_name: 'acme/payments-api',
  name: 'Payments API',
  mainbranch: { name: 'main' },
  updated_on: '2026-10-09T10:00:00Z',
  links: { clone: [{ name: 'https', href: 'https://dev@bitbucket.org/acme/payments-api.git' }] },
};

afterEach(() => vi.unstubAllGlobals());

describe('The repositories of a Bitbucket credential, for an import', () => {
  test('Given a search and the cursor of the second page, when the repositories are listed, then Bitbucket is asked for the member’s second page, by name, the most recently updated first, and the cursor of the third is told', async () => {
    const fetch = answering({ values: [payments], next: 'https://api.bitbucket.org/2.0/x?page=3' });

    const page = await client().listRepositories(developer, { query: 'pay "x"', cursor: '2' });

    const url = new URL(urlOf(fetch));
    expect(url.pathname).toBe('/2.0/repositories');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      role: 'member',
      sort: '-updated_on',
      pagelen: '50',
      page: '2',
      q: 'name ~ "pay \\"x\\""',
    });
    expect(page).toEqual({
      repositories: [
        {
          slug: 'acme/payments-api',
          name: 'payments-api',
          remoteUrl: 'https://bitbucket.org/acme/payments-api.git',
          mainBranch: 'main',
          updatedOn: '2026-10-09T10:00:00Z',
        },
      ],
      nextCursor: '3',
    });
  });

  test('Given no search and no cursor, when the only page is listed, then the first page is asked, no query is sent and there is no next cursor', async () => {
    const fetch = answering({ values: [] });

    const page = await client().listRepositories(developer, { query: '', cursor: null });

    const url = new URL(urlOf(fetch));
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.has('q')).toBe(false);
    expect(page).toEqual({ repositories: [], nextCursor: null });
  });

  test('Given no cursor, when the first page has a next one, then its cursor is the second page', async () => {
    answering({ values: [payments], next: 'https://api.bitbucket.org/2.0/x?page=2' });

    const page = await client().listRepositories(developer, { query: '', cursor: null });

    expect(page.nextCursor).toBe('2');
  });

  test('Given a slug, when one repository is read, then each of its segments is encoded into the path, its remote has no user in it, and its name is its slug’s, not the one Bitbucket shows', async () => {
    const fetch = answering({ ...payments, mainbranch: null });

    const repository = await client().getRepository(developer, 'acme/payments api');

    expect(urlOf(fetch)).toBe('https://api.bitbucket.org/2.0/repositories/acme/payments%20api');
    expect(repository).toEqual({
      slug: 'acme/payments-api',
      name: 'payments-api',
      remoteUrl: 'https://bitbucket.org/acme/payments-api.git',
      mainBranch: null,
      updatedOn: '2026-10-09T10:00:00Z',
    });
  });

  test('Given a slug, when the SSH URL the Runner clones it from is asked, then it is Bitbucket’s, with the machine’s git login and no user of the API (D83)', () => {
    const url = client().sshCloneUrlOf('acme/payments-api');

    expect(url).toBe('git@bitbucket.org:acme/payments-api.git');
    expect(url).toMatch(CLONE_URL);
  });
});

describe('The branches of a repository on Bitbucket, to choose a base branch (D120)', () => {
  test('Given a search, when the branches are listed, then Bitbucket is asked for the repository’s, by name, the most recently committed first, each segment of the slug encoded', async () => {
    const fetch = answering({
      values: [
        { name: 'master', target: { date: '2026-11-02T09:00:00+00:00' } },
        { name: 'develop' },
      ],
      next: 'https://api.bitbucket.org/2.0/x?page=2',
    });

    const page = await client().listBranches(developer, {
      repo: 'acme/payments api',
      query: 'ma"s',
      cursor: null,
    });

    const url = new URL(urlOf(fetch));
    expect(url.pathname).toBe('/2.0/repositories/acme/payments%20api/refs/branches');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      sort: '-target.date',
      pagelen: '50',
      page: '1',
      q: 'name ~ "ma\\"s"',
    });
    expect(page).toEqual({
      branches: [
        { name: 'master', committedOn: '2026-11-02T09:00:00+00:00' },
        { name: 'develop', committedOn: null },
      ],
      nextCursor: '2',
    });
  });

  test('Given the cursor of the third page, when the branches are listed, then Bitbucket is asked for the third page, and the last one tells no next cursor', async () => {
    const fetch = answering({ values: [] });

    expect(
      await client().listBranches(developer, {
        repo: 'acme/payments-api',
        query: '',
        cursor: '3',
      }),
    ).toEqual({ branches: [], nextCursor: null });
    expect(new URL(urlOf(fetch)).searchParams.get('page')).toBe('3');
  });

  test('Given no search, when the branches are listed, then no query is sent', async () => {
    const fetch = answering({ values: [] });

    expect(
      await client().listBranches(developer, {
        repo: 'acme/payments-api',
        query: '',
        cursor: null,
      }),
    ).toEqual({ branches: [], nextCursor: null });
    expect(new URL(urlOf(fetch)).searchParams.has('q')).toBe(false);
  });
});

describe('One branch of a repository on Bitbucket, by its name (D136)', () => {
  // Bitbucket answering one status, with a body that parses as a branch when it has one.
  const answeringStatus = (status: number) => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ name: 'feat/PAY-1', target: { date: '2026-11-02T09:00:00+00:00' } }),
          { status },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  test('Given a branch Bitbucket has, when it is looked up, then it exists, asked by its name, each segment encoded', async () => {
    const fetch = answeringStatus(200);

    expect(
      await client().branchExists(developer, { repo: 'acme/payments-api', branch: 'feat/PAY-1' }),
    ).toBe(true);
    expect(new URL(urlOf(fetch)).pathname).toBe(
      '/2.0/repositories/acme/payments-api/refs/branches/feat/PAY-1',
    );
  });

  test('Given a branch Bitbucket does not have (404), when it is looked up, then it does not exist; any other refusal is thrown', async () => {
    answeringStatus(404);
    expect(
      await client().branchExists(developer, { repo: 'acme/payments-api', branch: 'gone' }),
    ).toBe(false);

    answeringStatus(403);
    await expect(
      client().branchExists(developer, { repo: 'acme/payments-api', branch: 'gone' }),
    ).rejects.toMatchObject({ status: 403 });
  });
});

// A pull request as Bitbucket answers it, in Bitbucket's words for its state.
const pullRequestIn = (state: string) => pullRequestFrom(7, state, 'acme/app');

// A pull request of acme/app from a branch of a repository: its own, a fork's, or one gone (null).
const pullRequestFrom = (id: number, state: string, repository: string | null) => ({
  id,
  title: 'Fix the payments',
  state,
  source: {
    branch: { name: 'fix/payments' },
    repository: repository === null ? null : { full_name: repository },
  },
  destination: { branch: { name: 'main' }, repository: { full_name: 'acme/app' } },
});

describe('The pull requests of a repository on Bitbucket, in the domain’s words', () => {
  test.each([
    ['OPEN', 'open'],
    ['MERGED', 'merged'],
    ['DECLINED', 'closed'],
    ['SUPERSEDED', 'closed'],
  ])(
    'Given a pull request Bitbucket says is %s, when it is read, then it is %s',
    async (bitbucketState, state) => {
      answering(pullRequestIn(bitbucketState));

      const pullRequest = await client().getPullRequest(developer, { repo: 'acme/app', id: 7 });

      expect(pullRequest.state).toBe(state);
    },
  );

  test('Given a state Bitbucket does not have, when a pull request is read, then its answer is refused', async () => {
    answering(pullRequestIn('DRAFT'));

    await expect(client().getPullRequest(developer, { repo: 'acme/app', id: 7 })).rejects.toThrow();
    expect(pullRequestSchema.safeParse(pullRequestIn('DRAFT')).success).toBe(false);
  });
});

describe('The pull requests of forks on Bitbucket (D212)', () => {
  // Bitbucket answering its pages in turn.
  const answeringPages = (pages: readonly object[]) => {
    const fetch = vi.fn((_url: string) =>
      Promise.resolve(
        new Response(JSON.stringify(pages[fetch.mock.calls.length - 1] ?? {}), { status: 200 }),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  test('Given pull requests from a fork and from one deleted since, beside the repository’s own, when the open ones are read, then only the repository’s own is told', async () => {
    answeringPages([
      {
        values: [
          pullRequestFrom(9, 'OPEN', 'stranger/app'),
          pullRequestFrom(8, 'OPEN', null),
          pullRequestFrom(3, 'OPEN', 'acme/app'),
        ],
      },
    ]);

    const open = await client().listOpenPullRequests(developer, 'acme/app');

    expect(open.map(({ id }) => id)).toEqual([3]);
  });

  test('Given a fork’s open pull request that goes to a branch, and a branch none goes to, when each is asked, then the fork’s is told, and none (D136)', async () => {
    const fetch = answeringPages([
      { values: [pullRequestFrom(9, 'OPEN', 'stranger/app')] },
      { values: [] },
    ]);
    const ask = (branch: string) =>
      client().openPullRequestInto(developer, { repo: 'acme/app', branch });

    expect((await ask('release/2'))?.id).toBe(9);
    expect(await ask('release/3')).toBeNull();
    const asked = new URL(String(fetch.mock.calls[0]?.[0])).searchParams;
    expect(Object.fromEntries(asked)).toEqual({
      state: 'OPEN',
      pagelen: '1',
      q: 'destination.branch.name = "release/2"',
    });
  });

  test('Given a page of forks’ pull requests from branches of the same name, when a branch’s are read, then the next page is read on, and the repository’s own is found', async () => {
    const next = 'https://api.bitbucket.org/2.0/repositories/acme/app/pullrequests?page=2';
    const fetch = answeringPages([
      { values: [pullRequestFrom(9, 'OPEN', 'stranger/app')], next },
      { values: [pullRequestFrom(3, 'MERGED', 'acme/app')] },
    ]);

    const ofBranch = await client().listPullRequestsOfBranch(developer, {
      repo: 'acme/app',
      branch: 'fix/payments',
    });

    const asked = new URL(String(fetch.mock.calls[0]?.[0]));
    expect(asked.searchParams.get('q')).toBe('source.branch.name = "fix/payments"');
    expect(asked.searchParams.get('pagelen')).toBe('50');
    expect(fetch.mock.calls[1]?.[0]).toBe(next);
    expect(ofBranch.map(({ id }) => id)).toEqual([3]);
  });
});

describe('The open pull requests of several repositories on Bitbucket, one after the other', () => {
  // Bitbucket answering by repository: one that does not parse, one it refuses (403), one it reads.
  const answeringByRepository = (
    statusOf: (url: string) => number,
    bodyOf: (url: string) => object,
  ) =>
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(new Response(JSON.stringify(bodyOf(url)), { status: statusOf(url) })),
      ),
    );

  test('Given a repository whose answer does not parse and one Bitbucket refuses, when the open pull requests are read, then each fails alone and the third is read', async () => {
    answeringByRepository(
      (url) => (url.includes('acme/refused/') ? 403 : 200),
      (url) =>
        url.includes('acme/broken/')
          ? { values: [{ id: 'not a number' }] }
          : url.includes('acme/refused/')
            ? { error: { message: 'no access' } }
            : { values: [pullRequestIn('OPEN')] },
    );

    const reads = await client().listOpenPullRequestsOf(developer, [
      'acme/broken',
      'acme/refused',
      'acme/app',
    ]);

    expect(reads.map(({ repo, failure }) => [repo, failure !== null])).toEqual([
      ['acme/broken', true],
      ['acme/refused', true],
      ['acme/app', false],
    ]);
    expect(reads[2]?.pullRequests.map(({ state }) => state)).toEqual(['open']);
  });

  test('Given Bitbucket refusing the credential, when the open pull requests are read, then the whole read fails at once', async () => {
    answeringByRepository(
      () => 401,
      () => ({ error: { message: 'Unauthorized' } }),
    );

    await expect(
      client().listOpenPullRequestsOf(developer, ['acme/a', 'acme/b']),
    ).rejects.toMatchObject({ status: 401 });
  });
});

// A comment as Bitbucket answers it.
const commentOf = (id: number, extra: object = {}) => ({
  id,
  content: { raw: `comment ${id}` },
  created_on: `2026-11-0${id}T10:00:00Z`,
  ...extra,
});

// Bitbucket answering by the address asked: the comments, the repository — private unless said —, and
// the workspace's members, a 404 or the status given for who is not one.
const answeringComments = (
  values: readonly object[],
  {
    isPrivate = true,
    members = [],
    refused = 404,
  }: { isPrivate?: boolean; members?: readonly string[]; refused?: number } = {},
) => {
  const fetch = vi.fn((url: string) => {
    const member = /\/workspaces\/acme\/members\/(.+)$/.exec(decodeURIComponent(url))?.[1];
    const answers: [boolean, object, number][] = [
      [url.includes('/comments'), { values }, 200],
      [member !== undefined && members.includes(member), { user: {} }, 200],
      [member !== undefined, { error: { message: 'not a member' } }, refused],
      [true, { full_name: 'acme/app', is_private: isPrivate }, 200],
    ];
    const [, body, status] = answers.find(([holds]) => holds) ?? [true, {}, 404];
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

describe('Whose comments are heard on a public repository of Bitbucket (D212)', () => {
  const by = (id: number, uuid: string) => commentOf(id, { user: { uuid } });
  const read = () => client().listComments(developer, { repo: 'acme/app', id: 7, after: null });

  test('Given a public repository, when its comments are read, then those of its workspace’s members are told, a stranger’s and one with no user are not, each author is asked about once, and the newest cursor is the newest read', async () => {
    const fetch = answeringComments(
      [by(1, '{bea}'), by(2, '{stranger}'), by(3, '{bea}'), commentOf(4)],
      { isPrivate: false, members: ['{bea}'] },
    );

    const { comments, newest } = await read();

    expect(comments.map(({ id }) => id)).toEqual([1, 3]);
    expect(newest).toBe('2026-11-04T10:00:00Z|4');
    expect(fetch.mock.calls.map(([url]) => url).filter((url) => url.includes('members'))).toEqual([
      'https://api.bitbucket.org/2.0/workspaces/acme/members/%7Bbea%7D',
      'https://api.bitbucket.org/2.0/workspaces/acme/members/%7Bstranger%7D',
    ]);
  });

  test('Given a token that may not read the workspace, when a comment is read, then the read fails: the comment is neither heard nor passed over', async () => {
    answeringComments([by(1, '{bea}')], { isPrivate: false, refused: 403 });

    await expect(read()).rejects.toMatchObject({ status: 403 });
  });

  test('Given a public repository, when the credential is tested, then its workspace’s members are read too; a private one’s are not', async () => {
    const onPublic = answeringComments([], { isPrivate: false });
    await client().checkAccess(developer, 'acme/app');
    expect(onPublic.mock.calls.map(([url]) => url)).toContain(
      'https://api.bitbucket.org/2.0/workspaces/acme/members?pagelen=1',
    );

    const onPrivate = answeringComments([]);
    await client().checkAccess(developer, 'acme/app');
    expect(onPrivate.mock.calls.some(([url]) => url.includes('members'))).toBe(false);
  });
});

describe('The comments of a pull request on Bitbucket, after a cursor', () => {
  test('Given no cursor, when the comments are listed, then every one is asked, each with its creation time and its id as its cursor, deleted and resolved ones left out', async () => {
    const fetch = answeringComments([
      commentOf(1),
      commentOf(2, { deleted: true }),
      commentOf(3, { resolution: {} }),
    ]);

    const { comments } = await client().listComments(developer, {
      repo: 'acme/app',
      id: 7,
      after: null,
    });

    expect(new URL(urlOf(fetch)).searchParams.has('q')).toBe(false);
    expect(comments.map(({ id, cursor }) => ({ id, cursor }))).toEqual([
      { id: 1, cursor: '2026-11-01T10:00:00Z|1' },
    ]);
  });

  test.each([
    ['a cursor', '2026-11-04T10:00:00Z|4'],
    ['a bare id, as a ticket held it before', '4'],
  ])(
    'Given %s, when the comments are listed, then only those after its id are asked and kept',
    async (_case, after) => {
      const fetch = answeringComments([commentOf(4), commentOf(5)]);

      const { comments } = await client().listComments(developer, {
        repo: 'acme/app',
        id: 7,
        after,
      });

      expect(new URL(urlOf(fetch)).searchParams.get('q')).toBe('id > 4');
      expect(comments.map(({ id }) => id)).toEqual([5]);
    },
  );
});
