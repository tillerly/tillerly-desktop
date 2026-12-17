import { afterEach, describe, expect, test, vi } from 'vitest';
import { TRACKER_MAX_TICKETS } from '../../src/connectors/trackers/trackers.constants';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TrackerError } from '../../src/connectors/trackers/trackers.errors';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from '../../src/connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../src/connectors/vendors/utils/vendor-absence.utils';
import { GitHubFailureStrategy } from '../../src/providers/github/github-failure.strategy';
import { GitHubIssuesClient } from '../../src/providers/github/tracker/github-issues.client';
import { GitHubIssuesMapper } from '../../src/providers/github/tracker/github-issues.mapper';
import { GitHubIssueKeyUtils } from '../../src/providers/github/tracker/utils/github-issue-key.utils';
import { GitHubIssueSearchUtils } from '../../src/providers/github/tracker/utils/github-issue-search.utils';
import { GitHubMilestonesUtils } from '../../src/providers/github/tracker/utils/github-milestones.utils';
import { GitHubFailureUtils } from '../../src/providers/github/utils/github-failure.utils';
import { GitHubApiUtils } from '../../src/providers/github/utils/github-api.utils';
import { GitHubAudienceUtils } from '../../src/providers/github/utils/github-audience.utils';
import { developer } from '../integration/database';

// GitHub Issues as a ticket tracker (D129), read through GitHub's GraphQL API with the member's
// one token: what each query asks, and what is kept of the answer, in the tracker's words.
const keys = new GitHubIssueKeyUtils();
const failures = new GitHubFailureUtils(new JsonUtils());
const api = new GitHubApiUtils(
  {
    forUse: () =>
      Promise.resolve({ name: 'GitHub', url: null, headers: { Authorization: 'Bearer stub' } }),
  } as unknown as VendorConnections,
  new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
  failures,
  new VendorFailureSentencesUtils(),
  new GitHubFailureStrategy(),
);
const client = () =>
  new GitHubIssuesClient(
    api,
    new GitHubIssuesMapper(keys, new GitHubMilestonesUtils()),
    keys,
    new GitHubIssueSearchUtils(),
    new GitHubMilestonesUtils(),
    failures,
    new HeardCommentsUtils(),
    new GitHubAudienceUtils(api, new VendorAbsenceUtils()),
  );

interface SentQuery {
  query: string;
  variables: Record<string, string | number | null>;
}

// GitHub answering each query in turn with one of the bodies given, the last one again after them.
const answering = (...bodies: object[]) => {
  const fetch = vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(
      new Response(
        JSON.stringify(bodies[Math.min(fetch.mock.calls.length - 1, bodies.length - 1)]),
        { status: 200 },
      ),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const sent = (fetch: ReturnType<typeof answering>, call = 0): SentQuery =>
  JSON.parse(String(fetch.mock.calls[call]?.[1].body)) as SentQuery;

// An issue as GitHub answers it, open, unassigned and in no milestone, unless told otherwise.
const issue = (
  number: number,
  {
    state = 'OPEN',
    assignees = [] as { login: string; databaseId: number | null; name: string | null }[],
    milestone = null as {
      number: number;
      title: string;
      state: string;
      dueOn: string | null;
    } | null,
    subIssues = 0,
    parent = null as { number: number; title: string } | null,
    body = undefined as string | undefined,
  } = {},
) => ({
  number,
  title: `Issue ${number}`,
  state,
  updatedAt: '2026-11-10T10:00:00Z',
  repository: { nameWithOwner: 'acme/shop' },
  issueType: null,
  assignees: { nodes: assignees },
  labels: { nodes: [{ name: 'tillerly' }] },
  milestone,
  parent: parent && {
    number: parent.number,
    title: parent.title,
    repository: { nameWithOwner: 'acme/shop' },
  },
  subIssuesSummary: { total: subIssues },
  body,
});

const search = (nodes: object[], hasNextPage = false, endCursor: string | null = null) => ({
  data: { search: { pageInfo: { hasNextPage, endCursor }, nodes } },
});

const milestones = (nodes: { number: number; dueOn: string | null }[]) => ({
  data: { repository: { milestones: { nodes } } },
});

const SPRINT_2 = { number: 2, title: 'Sprint 2', state: 'OPEN', dueOn: '2026-11-14T00:00:00Z' };
const SPRINT_3 = { number: 3, title: 'Sprint 3', state: 'OPEN', dueOn: '2026-11-28T00:00:00Z' };

afterEach(() => vi.unstubAllGlobals());

describe('GitHubIssuesClient: GitHub Issues as a ticket tracker', () => {
  test('Given a project’s Issues repository and its label, when its tickets are listed, then GitHub’s search is asked for its open issues with the label, the most recently updated first, and the query sent is told', async () => {
    const fetch = answering(search([issue(12)]), milestones([]));

    const answer = await client().ticketsOf(developer, {
      siteUrl: 'https://api.github.com',
      sources: [{ projectKey: 'acme/shop', label: 'tillerly' }],
      includeDone: false,
    });

    const q = 'repo:acme/shop is:issue is:open label:"tillerly" sort:updated-desc';
    expect(sent(fetch).variables).toEqual({ q, first: 100, after: null });
    expect(answer.query).toBe(q);
    expect(answer.tickets.map((ticket) => ticket.key)).toEqual(['acme/shop#12']);
    expect(answer.truncated).toBe(false);
  });

  test('Given two projects and GitHub refusing the search of one — a repository it does not show the token —, when their tickets are listed, then the other’s issues are listed, the refused one is told unread, and its milestones are not asked', async () => {
    const fetch = answering(
      search([issue(12)]),
      { data: null, errors: [{ type: 'NOT_FOUND', message: 'Could not resolve acme/gone' }] },
      milestones([]),
    );

    const answer = await client().ticketsOf(developer, {
      siteUrl: 'https://api.github.com',
      sources: [
        { projectKey: 'acme/shop', label: null },
        { projectKey: 'acme/gone', label: null },
      ],
      includeDone: false,
    });

    expect(answer.tickets.map((ticket) => ticket.key)).toEqual(['acme/shop#12']);
    expect(answer.unread).toEqual(['acme/gone']);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(sent(fetch, 2).variables).toEqual({ owner: 'acme', name: 'shop' });
  });

  test('Given GitHub refusing every search — the token refused —, when the tickets are listed, then the site fails with GitHub’s words: no project is told unread', async () => {
    answering({ data: null, errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible' }] });

    await expect(
      client().ticketsOf(developer, {
        siteUrl: 'https://api.github.com',
        sources: [
          { projectKey: 'acme/shop', label: null },
          { projectKey: 'acme/ledger', label: null },
        ],
        includeDone: false,
      }),
    ).rejects.toThrow('Resource not accessible');
  });

  test('Given a project whose Tickets name no Issues repository, when the tracker is asked for its default, then it is the project’s own repository on GitHub, and none for a repository of another code host or of another shape', () => {
    expect(client().defaultProjectKeyOf({ codeHost: 'github', codeHostRepo: 'acme/shop' })).toBe(
      'acme/shop',
    );
    expect(
      client().defaultProjectKeyOf({ codeHost: 'bitbucket', codeHostRepo: 'acme/shop' }),
    ).toBeNull();
    expect(client().defaultProjectKeyOf({ codeHost: 'github', codeHostRepo: null })).toBeNull();
    expect(client().defaultProjectKeyOf({ codeHost: null, codeHostRepo: 'shop' })).toBeNull();
  });

  test('Given projects none of which names a repository of GitHub’s shape, when their epics are searched, then none is answered and GitHub is not asked: a search without repo: would read every repository', async () => {
    const fetch = answering(search([]));

    await expect(
      client().epicsOf(developer, {
        siteUrl: 'https://api.github.com',
        projectKeys: ['KL'],
        text: '',
      }),
    ).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Given an Issues repository that is not owner/name, when its tickets are listed, then the tracker refuses it before GitHub is asked: no qualifier reaches the search', async () => {
    const fetch = answering(search([]));

    await expect(
      client().ticketsOf(developer, {
        siteUrl: 'https://api.github.com',
        sources: [{ projectKey: 'acme/shop is:pr', label: null }],
        includeDone: false,
      }),
    ).rejects.toThrow('acme/shop is:pr is not a repository of GitHub');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Given issues open or closed, assigned or not, when they are read, then open and unassigned is to do, open and assigned in progress — the assignee its account’s id —, closed done', async () => {
    answering(
      search([
        issue(1),
        issue(2, { assignees: [{ login: 'dev', databaseId: 42, name: 'Dev' }] }),
        issue(3, { state: 'CLOSED' }),
      ]),
      milestones([]),
    );

    const { tickets } = await client().ticketsOf(developer, {
      siteUrl: 'https://api.github.com',
      sources: [{ projectKey: 'acme/shop', label: null }],
      includeDone: true,
    });

    expect(tickets.map(({ statusCategory, status }) => [statusCategory, status])).toEqual([
      ['todo', 'Open'],
      ['in_progress', 'Open'],
      ['done', 'Closed'],
    ]);
    expect(tickets[1]).toMatchObject({ assignee: 'Dev', assigneeId: '42' });
  });

  test('Given an issue with sub-issues and one under it, when they are read, then the first is an epic and the second’s parent is its key', async () => {
    answering(
      search([issue(10, { subIssues: 2 }), issue(11, { parent: { number: 10, title: 'Epic' } })]),
      milestones([]),
    );

    const { tickets } = await client().ticketsOf(developer, {
      siteUrl: 'https://api.github.com',
      sources: [{ projectKey: 'acme/shop', label: null }],
      includeDone: false,
    });

    expect(tickets.map(({ key, isEpic, parentKey }) => [key, isEpic, parentKey])).toEqual([
      ['acme/shop#10', true, null],
      ['acme/shop#11', false, 'acme/shop#10'],
    ]);
  });

  test('Given issues in milestones, when they are read, then the repository’s open milestone due the soonest is the active sprint, the other open ones future, the closed ones closed', async () => {
    answering(
      search([
        issue(1, { milestone: SPRINT_2 }),
        issue(2, { milestone: SPRINT_3 }),
        issue(3, {
          milestone: {
            number: 1,
            title: 'Sprint 1',
            state: 'CLOSED',
            dueOn: '2026-10-31T00:00:00Z',
          },
        }),
      ]),
      milestones([
        { number: 4, dueOn: null },
        { number: 3, dueOn: SPRINT_3.dueOn },
        { number: 2, dueOn: SPRINT_2.dueOn },
      ]),
    );

    const { tickets } = await client().ticketsOf(developer, {
      siteUrl: 'https://api.github.com',
      sources: [{ projectKey: 'acme/shop', label: null }],
      includeDone: true,
    });

    expect(tickets.map((ticket) => ticket.sprints)).toEqual([
      [{ id: 2, name: 'Sprint 2', state: 'active' }],
      [{ id: 3, name: 'Sprint 3', state: 'future' }],
      [{ id: 1, name: 'Sprint 1', state: 'closed' }],
    ]);
  });

  test('Given more issues than a page, when they are listed, then pages are read from GitHub’s cursor until the last', async () => {
    const fetch = answering(search([issue(1)], true, 'page-2'), search([issue(2)]), milestones([]));

    const { tickets } = await client().ticketsOf(developer, {
      siteUrl: 'https://api.github.com',
      sources: [{ projectKey: 'acme/shop', label: null }],
      includeDone: false,
    });

    expect(sent(fetch, 1).variables.after).toBe('page-2');
    expect(tickets.map((ticket) => ticket.key)).toEqual(['acme/shop#1', 'acme/shop#2']);
  });

  test('Given a first repository that leaves room for part of the second one’s only page, when they are listed, then the list is cut and says so; one it leaves no room for is not asked, and says so too', async () => {
    const numbered = (first: number, count: number) =>
      Array.from({ length: count }, (_, index) => issue(first + index));
    const full = search(numbered(1, TRACKER_MAX_TICKETS - 1));
    const list = (...searched: object[]) => {
      const fetch = answering(searched[0], searched[1] ?? milestones([]), milestones([]));
      return client()
        .ticketsOf(developer, {
          siteUrl: 'https://api.github.com',
          sources: [
            { projectKey: 'acme/shop', label: null },
            { projectKey: 'acme/api', label: null },
          ],
          includeDone: false,
        })
        .then(({ tickets, truncated }) => ({
          count: tickets.length,
          truncated,
          searches: fetch.mock.calls.filter((_, call) => 'q' in sent(fetch, call).variables).length,
        }));
    };

    expect(await list(full, search(numbered(5_000, 3)))).toEqual({
      count: TRACKER_MAX_TICKETS,
      truncated: true,
      searches: 2,
    });
    expect(await list(search(numbered(1, TRACKER_MAX_TICKETS)))).toEqual({
      count: TRACKER_MAX_TICKETS,
      truncated: true,
      searches: 1,
    });
  });

  test('Given the repositories of a plan and words, when its epics are listed, then their open issues whose title holds the words are searched, and only those with sub-issues are kept', async () => {
    const fetch = answering(search([issue(10, { subIssues: 1 }), issue(11)]));

    const epics = await client().epicsOf(developer, {
      siteUrl: 'https://api.github.com',
      projectKeys: ['acme/shop', 'acme/api'],
      text: 'checkout repo:other/secret',
    });

    expect(sent(fetch).variables.q).toBe(
      'repo:acme/shop repo:acme/api is:issue is:open checkout in:title sort:updated-desc',
    );
    expect(epics).toEqual([{ key: 'acme/shop#10', summary: 'Issue 10' }]);
  });

  test('Given an issue’s key, when its detail is read, then its repository and number are asked, its body is its description, and it has no story points', async () => {
    const fetch = answering({
      data: {
        repository: {
          issue: issue(12, { body: 'It fails.' }),
          milestones: { nodes: [] },
        },
      },
    });

    const detail = await client().ticketDetail(developer, {
      key: 'acme/shop#12',
      siteUrl: 'https://api.github.com',
    });

    expect(sent(fetch).variables).toEqual({ owner: 'acme', name: 'shop', number: 12 });
    expect(detail.description).toBe('It fails.');
    expect(detail.storyPoints).toBeNull();
    expect(detail.ticket.key).toBe('acme/shop#12');
  });

  test('Given an issue the token cannot see, when it is read, then the tracker refuses it, as a failure of the tracker', async () => {
    answering({ data: { repository: { issue: null, milestones: { nodes: [] } } } });

    const read = client().ticket(developer, { key: 'acme/shop#99', siteUrl: '' });

    await expect(read).rejects.toBeInstanceOf(TrackerError);
    await expect(read).rejects.toThrow('GitHub does not show the issue acme/shop#99 to the token');
  });

  test('Given a key that is not an issue’s, when it is read, then the tracker refuses it before GitHub is asked', async () => {
    const fetch = answering({});

    const read = client().ticket(developer, { key: 'ACME-12', siteUrl: '' });

    await expect(read).rejects.toMatchObject({
      code: 'TICKET_KEY_REFUSED',
      message: 'ACME-12 is not a ticket of GitHub: write it owner/repo#12',
    });
    await expect(read).rejects.not.toBeInstanceOf(TrackerError);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Given an issue’s comments, when the latest are read, then they are newest first, and a bot’s is an integration’s', async () => {
    answering({
      data: {
        repository: {
          issue: {
            comments: {
              nodes: [
                {
                  databaseId: 1,
                  createdAt: '2026-11-10T10:00:00Z',
                  author: { __typename: 'User', login: 'ada' },
                },
                {
                  databaseId: 2,
                  createdAt: '2026-11-10T11:00:00Z',
                  author: { __typename: 'Bot', login: 'actions' },
                },
                { databaseId: 3, createdAt: '2026-11-10T12:00:00Z', author: null },
              ],
            },
          },
        },
      },
    });

    const comments = await client().latestComments(developer, {
      key: 'acme/shop#12',
      siteUrl: '',
    });

    expect(comments).toEqual([
      { id: '3', created: '2026-11-10T12:00:00Z', fromIntegration: false, author: null },
      { id: '2', created: '2026-11-10T11:00:00Z', fromIntegration: true, author: 'actions' },
      { id: '1', created: '2026-11-10T10:00:00Z', fromIntegration: false, author: 'ada' },
    ]);
  });

  // GitHub answering whether the repository is private, then what each user may do in it.
  const answeringAudience = (
    isPrivate: boolean,
    permissions: Readonly<Partial<Record<string, string>>>,
  ) => {
    const fetch = vi.fn((url: string) => {
      const login = /collaborators\/([^/]+)\/permission$/.exec(url)?.[1];
      const permission = permissions[login ?? ''];
      if (login === undefined) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: { repository: { isPrivate } } }), { status: 200 }),
        );
      }
      return Promise.resolve(
        permission === undefined
          ? new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
          : new Response(JSON.stringify({ permission }), { status: 200 }),
      );
    });
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };
  const written = [
    { id: '1', created: '2026-11-10T10:00:00Z', fromIntegration: false, author: 'maintainer' },
    { id: '2', created: '2026-11-10T11:00:00Z', fromIntegration: false, author: 'stranger' },
    { id: '3', created: '2026-11-10T12:00:00Z', fromIntegration: false, author: 'reader' },
    { id: '4', created: '2026-11-10T13:00:00Z', fromIntegration: false, author: null },
  ];
  const heardOf = () =>
    client().heardAmong(developer, { key: 'acme/shop#12', siteUrl: '', comments: written });

  test('Given comments on an issue of a repository anyone sees, when those heard are asked, then they are those of who may write in it; on a private one, everyone’s, nobody asked about (D212)', async () => {
    const fetch = answeringAudience(false, { maintainer: 'write', reader: 'read' });
    expect((await heardOf()).map(({ id }) => id)).toEqual(['1']);
    expect(fetch.mock.calls.slice(1).map(([url]) => url)).toEqual(
      ['maintainer', 'stranger', 'reader'].map(
        (login) => `https://api.github.com/repos/acme/shop/collaborators/${login}/permission`,
      ),
    );

    const onPrivate = answeringAudience(true, {});
    expect(await heardOf()).toEqual(written);
    expect(onPrivate).toHaveBeenCalledTimes(1);
  });

  test('Given the token, when the account is asked, then it is the viewer, its id the account’s', async () => {
    answering({ data: { viewer: { login: 'dev', databaseId: 42, name: null } } });

    expect(await client().myself(developer, { siteUrl: '' })).toEqual({ id: '42', name: 'dev' });
  });

  test('Given an issue’s key, then its branch’s segment is its repository’s name and number, and its page’s template names the parts of the key', () => {
    expect(client().branchSegmentOf('acme/shop#12')).toBe('shop-12');
    const page = client().ticketUrlTemplate('https://api.github.com');
    expect(page.template).toBe('https://github.com/{1}/{2}/issues/{3}');
    expect(new RegExp(page.keyPattern ?? '').exec('acme/shop#12')?.slice(1)).toEqual([
      'acme',
      'shop',
      '12',
    ]);
  });
});
