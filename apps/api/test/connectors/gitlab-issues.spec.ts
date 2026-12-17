import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TRACKER_MAX_TICKETS } from '../../src/connectors/trackers/trackers.constants';
import { TrackerError } from '../../src/connectors/trackers/trackers.errors';
import type {
  TrackerSearch,
  TrackerSource,
} from '../../src/connectors/trackers/trackers.interface';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from '../../src/connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../src/connectors/vendors/utils/vendor-absence.utils';
import { GitLabFailureStrategy } from '../../src/providers/gitlab/gitlab-failure.strategy';
import { GitLabIssuesClient } from '../../src/providers/gitlab/tracker/gitlab-issues.client';
import { GitLabIssuesMapper } from '../../src/providers/gitlab/tracker/gitlab-issues.mapper';
import type { GitLabEpicWorkItem } from '../../src/providers/gitlab/tracker/gitlab-issues.types';
import { GitLabEpicsUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-epics.utils';
import { GitLabIssueKeyUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-issue-key.utils';
import { GitLabIssuePathsUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-issue-paths.utils';
import { GitLabIterationsUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-iterations.utils';
import { GitLabProjectPathUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-project-path.utils';
import { GitLabApiUtils } from '../../src/providers/gitlab/utils/gitlab-api.utils';
import { GitLabFailureUtils } from '../../src/providers/gitlab/utils/gitlab-failure.utils';
import { GitLabAudienceUtils } from '../../src/providers/gitlab/utils/gitlab-audience.utils';
import { GitLabReadsUtils } from '../../src/providers/gitlab/utils/gitlab-reads.utils';
import { developer } from '../integration/database';

// GitLab's issues as a ticket tracker (D162), read through its REST API, and its groups' epics
// through its GraphQL API, with the member's one token: the address of each call, and what
// is kept of the answer, in the tracker's words.

// GitLab's API with a token, at the URL stored on the member's connector; none is gitlab.com's.
const apiAt = (url: string | null) =>
  new GitLabApiUtils(
    {
      forUse: () =>
        Promise.resolve({ name: 'GitLab', url, headers: { Authorization: 'Bearer stub' } }),
    } as unknown as VendorConnections,
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new GitLabFailureUtils(new JsonUtils()),
    new VendorFailureSentencesUtils(),
    new GitLabFailureStrategy(),
  );
const projects = new GitLabProjectPathUtils();
const keys = new GitLabIssueKeyUtils(projects);
const epics = new GitLabEpicsUtils(projects);
const iterations = new GitLabIterationsUtils();
const clientAt = (url: string | null) => {
  const api = apiAt(url);
  return new GitLabIssuesClient(
    api,
    new GitLabIssuesMapper(keys, epics, iterations),
    keys,
    new GitLabIssuePathsUtils(api, projects),
    epics,
    iterations,
    new GitLabReadsUtils(),
    new HeardCommentsUtils(),
    new GitLabAudienceUtils(api, new VendorAbsenceUtils()),
  );
};
const client = () => clientAt(null);

// What GitLab answers one request with: a status, a body, and the page after it when it names one.
interface Answer {
  status: number;
  body: object;
  nextPage?: number;
}

// What an issue is made of in a test, all optional: open, unassigned, in no iteration and no epic.
interface IssueParts {
  project?: string;
  state?: 'opened' | 'closed';
  assignees?: readonly IssueAccount[];
  issueType?: string | null;
  iteration?: IssueIteration | null;
  epic?: IssueEpic | null;
}

interface IssueAccount {
  id: number;
  username: string;
  name: string | null;
}

interface IssueIteration {
  id: number;
  title: string | null;
  start_date: string;
  due_date: string;
}

interface IssueEpic {
  iid: number;
  title: string;
  url: string;
}

// A GraphQL query as sent: its text and its variables.
interface SentQuery {
  query: string;
  variables: Record<string, string | number | null>;
}

const ok = (body: object): Answer => ({ status: 200, body });

// A list's page that names the page after it, as GitLab does in a header.
const page = (body: object, nextPage: number): Answer => ({ status: 200, body, nextPage });

// GitLab answering each request in turn with the answers given, one each: a request more than the
// test expects is not answered, and fails it.
const answering = (answers: readonly Answer[]) => {
  const fetch = vi.fn((url: string, _init: RequestInit) => {
    const answer = answers.at(fetch.mock.calls.length - 1);
    if (answer === undefined) {
      return Promise.reject(new Error(`A request the test does not expect: ${url}`));
    }
    return Promise.resolve(
      new Response(JSON.stringify(answer.body), {
        status: answer.status,
        headers: { 'x-next-page': String(answer.nextPage ?? '') },
      }),
    );
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const urlOf = (fetch: ReturnType<typeof answering>, call = 0): URL =>
  new URL(String(fetch.mock.calls[call]?.[0]));

// An issue as GitLab answers it.
const issue = (iid: number, parts: IssueParts = {}) => ({
  iid,
  title: `Issue ${iid}`,
  state: parts.state ?? 'opened',
  labels: ['tillerly'],
  assignees: parts.assignees ?? [],
  issue_type: parts.issueType === undefined ? 'issue' : parts.issueType,
  references: { full: `${parts.project ?? 'acme/platform/shop'}#${iid}` },
  updated_at: '2026-11-20T10:00:00Z',
  iteration: parts.iteration ?? null,
  epic: parts.epic ?? null,
});

// A group's epic as GitLab's GraphQL API answers it, and one group's answer of epics.
const epicNode = (
  iid: string,
  title: string,
  group: string,
  updatedAt: string,
): GitLabEpicWorkItem => ({ iid, title, updatedAt, namespace: { fullPath: group } });

const epicsOf = (nodes: readonly GitLabEpicWorkItem[]) => ({
  data: { group: { workItems: { nodes } } },
});

// As many issues in a row, from a number on.
const issues = (from: number, count: number) =>
  Array.from({ length: count }, (_unused, index) => issue(from + index));

// An issue with its description and its weight, as GitLab answers one read alone.
const issueDetail = (iid: number, description: string, weight: number) => ({
  iid,
  title: `Issue ${iid}`,
  state: 'opened',
  labels: ['tillerly'],
  assignees: [],
  issue_type: 'issue',
  references: { full: `acme/platform/shop#${iid}` },
  updated_at: '2026-11-20T10:00:00Z',
  iteration: null,
  epic: null,
  description,
  weight,
});

const SOURCE: TrackerSource = { projectKey: 'acme/platform/shop', label: 'tillerly' };
const search = (sources: TrackerSource[] = [SOURCE], includeDone = false): TrackerSearch => ({
  siteUrl: 'https://gitlab.com/api/v4',
  sources,
  includeDone,
});

describe('GitLabIssuesClient: GitLab’s issues as a ticket tracker', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-24T12:00:00Z') }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('Given a project’s Issues project and its label, when its tickets are listed, then its open issues with the label are read, the most recently updated first, and the path read is told', async () => {
    const fetch = answering([ok([issue(12)])]);

    const answer = await client().ticketsOf(developer, search());

    const url = urlOf(fetch);
    expect(url.pathname).toBe('/api/v4/projects/acme%2Fplatform%2Fshop/issues');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      order_by: 'updated_at',
      sort: 'desc',
      state: 'opened',
      labels: 'tillerly',
      per_page: '100',
      page: '1',
    });
    expect(answer.tickets.map((ticket) => ticket.key)).toEqual(['acme/platform/shop#12']);
    expect(answer.query).toBe(
      'projects/acme%2Fplatform%2Fshop/issues?order_by=updated_at&sort=desc&state=opened&labels=tillerly&per_page=100&page=1',
    );
    expect(answer).toMatchObject({ truncated: false, unread: [] });
  });

  test('Given the done tickets counted, when they are listed, then every issue is read, open or closed', async () => {
    const fetch = answering([ok([])]);

    await client().ticketsOf(developer, search([SOURCE], true));

    expect(urlOf(fetch).searchParams.has('state')).toBe(false);
  });

  test('Given two projects and GitLab refusing one — a project it does not show the token —, when their tickets are listed, then the other’s issues are listed and the refused one is told unread', async () => {
    answering([
      { status: 404, body: { message: '404 Project Not Found' } },
      ok([issue(3, { project: 'acme/tools' })]),
    ]);

    const answer = await client().ticketsOf(
      developer,
      search([SOURCE, { projectKey: 'acme/tools', label: null }]),
    );

    expect(answer.tickets.map((ticket) => ticket.key)).toEqual(['acme/tools#3']);
    expect(answer.unread).toEqual(['acme/platform/shop']);
  });

  test.each([
    ['the token refused', 401],
    ['the rate limit reached', 429],
  ])(
    'Given %s on the first project, when the tickets are listed, then the site fails at once, in GitLab’s words: the read is the whole site’s, not one project’s',
    async (_case, status) => {
      const fetch = answering([{ status, body: { message: 'no' } }]);

      await expect(
        client().ticketsOf(developer, search([SOURCE, { projectKey: 'acme/tools', label: null }])),
      ).rejects.toBeInstanceOf(TrackerError);
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );

  test('Given GitLab refusing every project, when the tickets are listed, then the site fails with the first refusal', async () => {
    answering([{ status: 403, body: { message: 'insufficient permissions' } }]);

    await expect(client().ticketsOf(developer, search())).rejects.toThrow(
      'GitLab refused the request (403): insufficient permissions',
    );
  });

  test('Given an Issues project that is not a path of GitLab’s, when its tickets are listed, then the tracker refuses it before GitLab is asked', async () => {
    const fetch = answering([ok([])]);

    await expect(
      client().ticketsOf(developer, search([{ projectKey: 'shop', label: null }])),
    ).rejects.toThrow('shop is not a project of GitLab');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Given issues open or closed, assigned or not, when they are read, then open and unassigned is to do, open and assigned in progress — the assignee its account’s id —, closed done, as on GitHub', async () => {
    const ada: IssueAccount = { id: 7, username: 'ada', name: 'Ada' };
    answering([
      ok([
        issue(1),
        issue(2, { assignees: [ada] }),
        issue(3, { state: 'closed', issueType: 'incident' }),
      ]),
    ]);

    const { tickets } = await client().ticketsOf(developer, search());

    expect(
      tickets.map(({ status, statusCategory, assignee, assigneeId, issueType }) => ({
        status,
        statusCategory,
        assignee,
        assigneeId,
        issueType,
      })),
    ).toEqual([
      {
        status: 'Open',
        statusCategory: 'todo',
        assignee: null,
        assigneeId: null,
        issueType: 'Issue',
      },
      {
        status: 'Open',
        statusCategory: 'in_progress',
        assignee: 'Ada',
        assigneeId: '7',
        issueType: 'Issue',
      },
      {
        status: 'Closed',
        statusCategory: 'done',
        assignee: null,
        assigneeId: null,
        issueType: 'Incident',
      },
    ]);
    expect(tickets[0]).toMatchObject({
      projectKey: 'acme/platform/shop',
      isEpic: false,
      labels: ['tillerly'],
      components: [],
      priority: null,
    });
  });

  test('Given issues in iterations, when they are read on `2026-11-24`, then the iteration around today is the active sprint, one after it future, one before it closed, and one with no title is named by its dates', async () => {
    answering([
      ok([
        issue(1, {
          iteration: { id: 4, title: 'Sprint 4', start_date: '2026-11-17', due_date: '2026-11-30' },
        }),
        issue(2, {
          iteration: { id: 5, title: null, start_date: '2026-12-01', due_date: '2026-12-14' },
        }),
        issue(3, {
          iteration: { id: 3, title: 'Sprint 3', start_date: '2026-11-03', due_date: '2026-11-16' },
        }),
        issue(4),
      ]),
    ]);

    const { tickets } = await client().ticketsOf(developer, search());

    expect(tickets.map((ticket) => ticket.sprints)).toEqual([
      [{ id: 4, name: 'Sprint 4', state: 'active' }],
      [{ id: 5, name: '2026-12-01 – 2026-12-14', state: 'future' }],
      [{ id: 3, name: 'Sprint 3', state: 'closed' }],
      [],
    ]);
  });

  test('Given an issue under its group’s epic, when it is read, then its parent is the epic’s key, group&iid, from the epic’s page', async () => {
    answering([
      ok([
        issue(1, { epic: { iid: 5, title: 'Checkout', url: '/groups/acme/platform/-/epics/5' } }),
      ]),
    ]);

    const [ticket] = (await client().ticketsOf(developer, search())).tickets;

    expect(ticket).toMatchObject({ parentKey: 'acme/platform&5', parentSummary: 'Checkout' });
  });

  test('Given more issues than a page, when they are listed, then each page names the one read after it, until one names none', async () => {
    const fetch = answering([page(issues(1, 100), 2), ok([issue(101)])]);

    const answer = await client().ticketsOf(developer, search());

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(urlOf(fetch, 1).searchParams.get('page')).toBe('2');
    expect(answer.tickets).toHaveLength(101);
    expect(answer.truncated).toBe(false);
  });

  test('Given a last page that is full and names no page after it, when the issues are listed, then nothing more is asked and nothing is said to be left out', async () => {
    const fetch = answering([ok(issues(1, 100))]);

    const answer = await client().ticketsOf(developer, search());

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(answer.tickets).toHaveLength(100);
    expect(answer.truncated).toBe(false);
  });

  test('Given as many issues as the tracker lists at most and a page more, when they are listed, then the page more is not read and the list says it is truncated', async () => {
    // Ten pages of a hundred are the thousand listed at most; the tenth names an eleventh.
    const fetch = answering(
      Array.from({ length: 10 }, (_unused, index) => page(issues(index * 100 + 1, 100), index + 2)),
    );

    const answer = await client().ticketsOf(developer, search());

    expect(fetch).toHaveBeenCalledTimes(10);
    expect(answer.tickets).toHaveLength(TRACKER_MAX_TICKETS);
    expect(answer.truncated).toBe(true);
  });

  test('Given a project whose Tickets name no Issues project, when the tracker is asked for its default, then it is the project’s own on GitLab, and none for a repository of another code host', () => {
    expect(
      client().defaultProjectKeyOf({ codeHost: 'gitlab', codeHostRepo: 'acme/platform/shop' }),
    ).toBe('acme/platform/shop');
    expect(
      client().defaultProjectKeyOf({ codeHost: 'github', codeHostRepo: 'acme/shop' }),
    ).toBeNull();
    expect(client().defaultProjectKeyOf({ codeHost: 'gitlab', codeHostRepo: null })).toBeNull();
  });

  test('Given the projects of a plan and words, when its epics are listed, then each project’s group is asked over GraphQL for its open epics and its ancestors’, each epic once, keyed group&iid', async () => {
    const fetch = answering([
      ok({
        data: {
          group: {
            workItems: {
              nodes: [
                epicNode('5', 'Checkout', 'acme/platform', '2026-11-20T10:00:00Z'),
                epicNode('2', 'Payments', 'acme', '2026-11-18T10:00:00Z'),
              ],
            },
          },
        },
      }),
    ]);

    const found = await client().epicsOf(developer, {
      siteUrl: 'https://gitlab.com/api/v4',
      projectKeys: ['acme/platform/shop', 'acme/platform/cart', 'not-a-path'],
      text: ' check ',
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]?.[0])).toBe('https://gitlab.com/api/graphql');
    const body = JSON.parse(String(fetch.mock.calls[0]?.[1].body)) as SentQuery;
    expect(body.query).toContain('workItems(types: [EPIC], state: opened');
    expect(body.variables).toEqual({ group: 'acme/platform', search: 'check', first: 50 });
    expect(found).toEqual([
      { key: 'acme/platform&5', summary: 'Checkout' },
      { key: 'acme&2', summary: 'Payments' },
    ]);
  });

  test('Given projects in two groups, when their epics are listed, then they are the most recently updated first across the groups, an ancestor’s epic both groups answer offered once', async () => {
    answering([
      ok(epicsOf([epicNode('5', 'Checkout', 'acme', '2026-11-01T10:00:00Z')])),
      ok(
        epicsOf([
          epicNode('9', 'Fresh', 'globex', '2026-11-22T10:00:00Z'),
          epicNode('5', 'Checkout', 'acme', '2026-11-01T10:00:00Z'),
        ]),
      ),
    ]);

    const found = await client().epicsOf(developer, {
      siteUrl: 'https://gitlab.com/api/v4',
      projectKeys: ['acme/shop', 'globex/cart'],
      text: '',
    });

    expect(found).toEqual([
      { key: 'globex&9', summary: 'Fresh' },
      { key: 'acme&5', summary: 'Checkout' },
    ]);
  });

  test('Given one group whose epics’ query GitLab refuses and another that answers, when the epics are listed, then the other’s are offered', async () => {
    answering([
      ok({ data: null, errors: [{ message: 'Insufficient permission' }] }),
      ok(epicsOf([epicNode('9', 'Fresh', 'globex', '2026-11-22T10:00:00Z')])),
    ]);

    const found = await client().epicsOf(developer, {
      siteUrl: 'https://gitlab.com/api/v4',
      projectKeys: ['acme/shop', 'globex/cart'],
      text: '',
    });

    expect(found).toEqual([{ key: 'globex&9', summary: 'Fresh' }]);
  });

  test('Given a token GitLab refuses, when the epics of two groups are listed, then the refusal is thrown at once, the second group not asked', async () => {
    const fetch = answering([{ status: 401, body: { message: '401 Unauthorized' } }]);

    await expect(
      client().epicsOf(developer, {
        siteUrl: 'https://gitlab.com/api/v4',
        projectKeys: ['acme/shop', 'globex/cart'],
        text: '',
      }),
    ).rejects.toThrow('GitLab refused the token (401)');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('Given a GitLab in a folder of its address, when the epics are listed, then its GraphQL API is asked beside its REST API; and a URL that is not its REST API’s is refused before anything is asked', async () => {
    const fetch = answering([ok(epicsOf([]))]);
    const search = { siteUrl: '', projectKeys: ['acme/shop'], text: '' };

    await clientAt('https://git.acme.test/gitlab/api/v4/').epicsOf(developer, search);

    expect(String(fetch.mock.calls[0]?.[0])).toBe('https://git.acme.test/gitlab/api/graphql');
    await expect(
      clientAt('https://git.acme.test/gitlab').epicsOf(developer, search),
    ).rejects.toThrow('must end with /api/v4');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('Given a group GitLab shows the token none of — a tier with no epics —, when its epics are listed, then there are none', async () => {
    answering([ok({ data: { group: null } })]);

    await expect(
      client().epicsOf(developer, {
        siteUrl: 'https://gitlab.com/api/v4',
        projectKeys: ['acme/shop'],
        text: '',
      }),
    ).resolves.toEqual([]);
  });

  test('Given GitLab answering the epics’ query with errors, when they are listed, then the tracker refuses it in GitLab’s words', async () => {
    answering([ok({ data: null, errors: [{ message: 'Field workItems is unknown' }] })]);

    await expect(
      client().epicsOf(developer, {
        siteUrl: 'https://gitlab.com/api/v4',
        projectKeys: ['acme/shop'],
        text: '',
      }),
    ).rejects.toThrow('GitLab refused the query: Field workItems is unknown');
  });

  test('Given an issue’s key, when its detail is read, then its project and number are asked, its description is kept and its weight is its story points', async () => {
    const fetch = answering([ok(issueDetail(12, 'The cart', 3))]);

    const detail = await client().ticketDetail(developer, {
      key: 'acme/platform/shop#12',
      siteUrl: '',
    });

    expect(urlOf(fetch).pathname).toBe('/api/v4/projects/acme%2Fplatform%2Fshop/issues/12');
    expect(detail).toMatchObject({ description: 'The cart', storyPoints: 3 });
    expect(detail.ticket.key).toBe('acme/platform/shop#12');
  });

  test('Given a key that is not an issue’s, when it is read, then the tracker refuses it before GitLab is asked', async () => {
    const fetch = answering([ok({})]);

    const read = client().ticket(developer, { key: 'PAYX-12', siteUrl: '' });

    await expect(read).rejects.toMatchObject({
      code: 'TICKET_KEY_REFUSED',
      message: 'PAYX-12 is not a ticket of GitLab: write it group/project#12',
    });
    await expect(read).rejects.not.toBeInstanceOf(TrackerError);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Given an issue’s notes, when the latest are read, then they are asked newest first, and one GitLab wrote itself is an integration’s', async () => {
    const fetch = answering([
      ok([
        { id: 9, created_at: '2026-11-21T10:00:00Z', system: true, author: { id: 7 } },
        { id: 8, created_at: '2026-11-20T10:00:00Z', system: false },
      ]),
    ]);

    const comments = await client().latestComments(developer, {
      key: 'acme/platform/shop#12',
      siteUrl: '',
    });

    const url = urlOf(fetch);
    expect(url.pathname).toBe('/api/v4/projects/acme%2Fplatform%2Fshop/issues/12/notes');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      sort: 'desc',
      order_by: 'created_at',
      per_page: '20',
    });
    expect(comments).toEqual([
      { id: '9', created: '2026-11-21T10:00:00Z', fromIntegration: true, author: '7' },
      { id: '8', created: '2026-11-20T10:00:00Z', fromIntegration: false, author: null },
    ]);
  });

  test('Given notes on an issue of a project anyone sees, when those heard are asked, then they are those of who pushes to it; on a private one, everyone’s, nobody asked about (D212)', async () => {
    const written = ['1', '2', '3', null].map((author, index) => ({
      id: String(index),
      created: '2026-11-20T10:00:00Z',
      fromIntegration: false,
      author,
    }));
    const heardOf = () =>
      client().heardAmong(developer, {
        key: 'acme/platform/shop#12',
        siteUrl: '',
        comments: written,
      });
    const fetch = answering([
      ok({ visibility: 'public' }),
      ok({ access_level: 30 }),
      ok({ access_level: 20 }),
      { status: 404, body: { message: '404 Not found' } },
    ]);
    expect((await heardOf()).map(({ author }) => author)).toEqual(['1']);
    expect([1, 2, 3].map((call) => urlOf(fetch, call).pathname)).toEqual(
      [1, 2, 3].map((id) => `/api/v4/projects/acme%2Fplatform%2Fshop/members/all/${id}`),
    );

    answering([ok({ visibility: 'private' })]);
    expect(await heardOf()).toEqual(written);
  });

  test('Given the token, when the account is asked, then it is the user’s, its id the account’s, and the connection test names it', async () => {
    const ada = ok({ id: 7, username: 'ada', name: 'Ada' });
    answering([ada, ada]);

    await expect(client().myself(developer, { siteUrl: '' })).resolves.toEqual({
      id: '7',
      name: 'Ada',
    });
    await expect(client().checkAccess(developer, 'gitlab')).resolves.toBe(
      "Can read GitLab's issues as Ada",
    );
  });

  test('Given an issue’s key, then its branch’s segment is its project’s name and number, and its page’s template names the parts of the key', () => {
    expect(client().branchSegmentOf('acme/platform/shop#12')).toBe('shop-12');
    const { template, keyPattern } = client().ticketUrlTemplate('https://gitlab.com/api/v4');
    expect(template).toBe('https://gitlab.com/{1}/-/issues/{2}');
    expect(new RegExp(keyPattern ?? '').exec('acme/platform/shop#12')?.slice(1)).toEqual([
      'acme/platform/shop',
      '12',
    ]);
  });
});
