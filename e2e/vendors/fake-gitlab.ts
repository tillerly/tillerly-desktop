import {
  FAKE_BRANCHES,
  FAKE_GITLAB_ACCOUNT,
  FAKE_GITLAB_EPICS,
  FAKE_GITLAB_ISSUES,
  FAKE_GITLAB_MCP_TOOLS,
  FAKE_GITLAB_PROJECTS,
  LEGACY_GITLAB_TOKEN,
  REFUSED_TOKEN,
} from './vendors.constants';
import type {
  FakeAnswer,
  FakeComment,
  FakeGitLabAuthor,
  FakeGitLabIssue,
  FakeGitLabQuery,
  FakeMcpMessage,
  FakePipeline,
  FakePullRequest,
} from './vendors.interface';
import type { OpenReads } from './open-reads';

// When the fake projects and branches were last updated: one minute apart, the first the newest.
const NEWEST = Date.parse('2026-11-01T12:00:00Z');
const minutesBefore = (index: number): string => new Date(NEWEST - index * 60_000).toISOString();

// The id of the note GitLab writes itself on every merge request of the fake: above every id a test
// gives a note, so that a review started for it would be seen.
const SYSTEM_NOTE_ID = 9_000_000;

// The last segment of a project's path, its own name: what is left is its group's path.
const LAST_SEGMENT = /\/[^/]+$/;

const ok = (body: object): FakeAnswer => ({ status: 200, body });
const notFound = (what: string): FakeAnswer => ({
  status: 404,
  body: { message: `404 ${what} Not Found` },
});

// One page of a list, as GitLab's offset pagination cuts it, and the page after it in its header
// (`x-next-page`), empty on the last.
const pageOf = <T>(items: readonly T[], search: URLSearchParams): FakeAnswer => {
  const perPage = Number(search.get('per_page') ?? 20);
  const page = Number(search.get('page') ?? 1);
  const next = page * perPage < items.length ? String(page + 1) : '';
  return {
    status: 200,
    body: items.slice((page - 1) * perPage, page * perPage),
    headers: { 'x-next-page': next },
  };
};

// A day, in the milliseconds a date is made of: the current iteration runs a week either side of today.
const DAY_MS = 24 * 60 * 60 * 1000;
const dayOf = (offset: number): string =>
  new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);

// The ids GitLab gives the project of a merge request and a fork of it: only whether they are the same is
// read (D212).
const PROJECT_ID = 1;
const FORK_ID = 2;

// gitlab.com's REST API as the GitLabClient reads it, with the fake's projects, branches, merge
// requests and notes: enough for the connection test, the import, the base branch, the pull request
// sync, the review listener and the build sync. A project is named in a path by its whole path,
// encoded as one segment; its branches are listed by name, as GitLab lists them, never by their commits' dates.
export class FakeGitLab {
  constructor(private readonly openReads: OpenReads) {}

  private mergeRequests: FakePullRequest[] = [];
  private notes: FakeComment[] = [];
  private pipelines: FakePipeline[] = [];

  reset(): void {
    this.mergeRequests = [];
    this.notes = [];
    this.pipelines = [];
  }

  // A pipeline added, or replaced by its project and its id.
  putPipeline(pipeline: FakePipeline): void {
    this.pipelines = this.pipelines
      .filter((each) => each.project !== pipeline.project || each.id !== pipeline.id)
      .concat(pipeline);
  }

  // A merge request added, or replaced by its project and its number.
  putPullRequest(mergeRequest: FakePullRequest): void {
    this.mergeRequests = this.mergeRequests
      .filter((each) => each.repo !== mergeRequest.repo || each.id !== mergeRequest.id)
      .concat(mergeRequest);
  }

  addComment(note: FakeComment): void {
    this.notes = this.notes.concat(note);
  }

  answer(path: string, search: URLSearchParams, authorization: string | undefined): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { message: '401 Unauthorized' } };
    }
    const routes: [RegExp, (match: RegExpMatchArray) => FakeAnswer][] = [
      [/^\/user$/, () => ok(FAKE_GITLAB_ACCOUNT)],
      [/^\/projects$/, () => this.projects(search)],
      [/^\/projects\/([^/]+)$/, ([, id]) => this.project(this.slugOf(id))],
      [
        /^\/projects\/([^/]+)\/repository\/branches$/,
        ([, id]) => this.inProject(id, () => this.branches(search)),
      ],
      [
        /^\/projects\/([^/]+)\/repository\/branches\/([^/]+)$/,
        ([, id, name]) => this.inProject(id, () => this.branch(decodeURIComponent(name))),
      ],
      [
        /^\/projects\/([^/]+)\/repository\/commits\/([^/]+)$/,
        ([, id, hash]) => this.inProject(id, () => ok({ id: hash.padEnd(40, '0') })),
      ],
      [
        /^\/projects\/([^/]+)\/merge_requests$/,
        ([, id]) => this.inProject(id, (slug) => this.mergeRequestsOf(slug, search, authorization)),
      ],
      [
        /^\/projects\/([^/]+)\/merge_requests\/(\d+)$/,
        ([, id, iid]) => this.inProject(id, (slug) => this.mergeRequest(slug, Number(iid))),
      ],
      [
        /^\/projects\/([^/]+)\/issues$/,
        ([, id]) => this.inProject(id, (slug) => this.issuesOf(slug, search)),
      ],
      [
        /^\/projects\/([^/]+)\/issues\/(\d+)$/,
        ([, id, iid]) => this.inProject(id, (slug) => this.issue(slug, Number(iid))),
      ],
      [/^\/projects\/([^/]+)\/issues\/(\d+)\/notes$/, ([, id]) => this.inProject(id, () => ok([]))],
      [
        /^\/projects\/([^/]+)\/pipelines$/,
        ([, id]) => this.inProject(id, (slug) => this.pipelinesOf(slug, search)),
      ],
      [
        /^\/projects\/([^/]+)\/merge_requests\/(\d+)\/discussions$/,
        ([, id, iid]) =>
          this.inProject(id, (slug) => this.discussionsOf(slug, Number(iid), search)),
      ],
    ];
    for (const [pattern, route] of routes) {
      const match = path.match(pattern);
      if (match) {
        return route(match);
      }
    }
    return notFound('');
  }

  // GitLab's GraphQL API, as the tracker reads a group's epics: the open work items of type Epic
  // of the group and of its ancestors, whose title holds the words.
  answerQuery(read: FakeGitLabQuery, authorization: string | undefined): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { message: '401 Unauthorized' } };
    }
    const group = read.variables?.group ?? '';
    const words = (read.variables?.search ?? '').toLowerCase();
    const nodes = FAKE_GITLAB_EPICS.filter(
      (epic) => group === epic.group || group.startsWith(`${epic.group}/`),
    )
      .filter((epic) => epic.title.toLowerCase().includes(words))
      .map((epic) => ({
        iid: String(epic.iid),
        title: epic.title,
        updatedAt: epic.updatedAt,
        namespace: { fullPath: epic.group },
      }));
    return ok({ data: { group: { workItems: { nodes } } } });
  }

  // GitLab's MCP server, as an MCP client reaches it over Streamable HTTP with JSON answers (D166): a
  // legacy token refused with a 403 naming the scope it lacks, as gitlab.com refuses it; `initialize`
  // answered in the client's version, a notification taken, `tools/list` the fake's tools.
  answerMcp(message: FakeMcpMessage, authorization: string | undefined): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { message: '401 Unauthorized' } };
    }
    if (authorization === `Bearer ${LEGACY_GITLAB_TOKEN}`) {
      return {
        status: 403,
        body: {
          error: 'insufficient_scope',
          error_description:
            'The request requires higher privileges than provided by the access token.',
          scope: 'mcp',
        },
      };
    }
    return message.id === undefined
      ? { status: 202, body: {} }
      : this.mcpAnswerOf(message, message.id);
  }

  // A request's answer: its method's result, or JSON-RPC's "method not found".
  private mcpAnswerOf(message: FakeMcpMessage, id: number | string): FakeAnswer {
    const results = new Map<string, () => object>([
      [
        'initialize',
        () => ({
          protocolVersion: message.params?.protocolVersion ?? '',
          capabilities: { tools: {} },
          serverInfo: { name: 'GitLab', version: 'fake' },
        }),
      ],
      [
        'tools/list',
        () => ({
          tools: FAKE_GITLAB_MCP_TOOLS.map((name) => ({ name, inputSchema: { type: 'object' } })),
        }),
      ],
    ]);
    const result = results.get(message.method);
    return result
      ? ok({ jsonrpc: '2.0', id, result: result() })
      : ok({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } });
  }

  // A bearer, as the gitlab connector sends its token.
  private accepts(authorization: string | undefined): boolean {
    const [scheme, token] = (authorization ?? '').split(' ');
    return scheme === 'Bearer' && Boolean(token) && token !== REFUSED_TOKEN;
  }

  // A project's path, from the one encoded segment a path names it by.
  private slugOf(id: string): string {
    return decodeURIComponent(id);
  }

  // What a project the fake has answers; a 404 for any other, as GitLab answers one it does not show.
  private inProject(id: string, answer: (slug: string) => FakeAnswer): FakeAnswer {
    const slug = this.slugOf(id);
    return FAKE_GITLAB_PROJECTS.includes(slug) ? answer(slug) : notFound('Project');
  }

  private projects(search: URLSearchParams): FakeAnswer {
    const named = (search.get('search') ?? '').toLowerCase();
    const projects = FAKE_GITLAB_PROJECTS.map((slug, index) =>
      this.projectView(slug, index),
    ).filter((project) => project.path_with_namespace.toLowerCase().includes(named));
    return pageOf(projects, search);
  }

  private project(slug: string): FakeAnswer {
    const index = FAKE_GITLAB_PROJECTS.indexOf(slug);
    return index < 0 ? notFound('Project') : ok(this.projectView(slug, index));
  }

  // Its `name` is the one GitLab shows, which the service never reads.
  private projectView(slug: string, index: number) {
    return {
      path_with_namespace: slug,
      name: `Shown on GitLab ${index}`,
      default_branch: 'main',
      last_activity_at: minutesBefore(index),
      visibility: 'private',
    };
  }

  // By name, as GitLab lists them: `main` is among the last, though it is the most recently committed.
  private branches(search: URLSearchParams): FakeAnswer {
    const named = search.get('search') ?? '';
    const branches = FAKE_BRANCHES.map((name, index) => this.branchView(name, index))
      .filter(({ name }) => name.includes(named))
      .sort((a, b) => a.name.localeCompare(b.name));
    return pageOf(branches, search);
  }

  private branch(name: string): FakeAnswer {
    const index = FAKE_BRANCHES.indexOf(name);
    return index < 0 ? notFound('Branch') : ok(this.branchView(name, index));
  }

  private branchView(name: string, index: number) {
    return { name, commit: { committed_date: minutesBefore(index) } };
  }

  // The issues of a project: of a state unless none is named, with every label named.
  private issuesOf(slug: string, search: URLSearchParams): FakeAnswer {
    const state = search.get('state');
    const labels = (search.get('labels') ?? '').split(',').filter((label) => label !== '');
    const found = FAKE_GITLAB_ISSUES.filter((each) => each.project === slug)
      .filter((each) => state === null || each.state === state)
      .filter((each) => labels.every((label) => each.labels.includes(label)));
    return pageOf(
      found.map((each) => this.issueView(each)),
      search,
    );
  }

  private issue(slug: string, iid: number): FakeAnswer {
    const found = FAKE_GITLAB_ISSUES.find((each) => each.project === slug && each.iid === iid);
    return found ? ok(this.issueView(found)) : notFound('Issue');
  }

  // An issue as GitLab answers it on Premium: its epic, its group's, and the current iteration.
  private issueView(issue: FakeGitLabIssue): object {
    const group = issue.project.replace(LAST_SEGMENT, '');
    const epic = FAKE_GITLAB_EPICS.find(
      (each) => each.group === group && each.iid === issue.epicIid,
    );
    return {
      iid: issue.iid,
      title: issue.title,
      description: `${issue.title}, as the customer asked.`,
      state: issue.state,
      labels: issue.labels,
      assignees: [],
      issue_type: 'issue',
      references: { full: `${issue.project}#${issue.iid}` },
      updated_at: minutesBefore(issue.iid),
      weight: null,
      iteration: {
        id: 90,
        title: 'Sprint 48',
        start_date: dayOf(-7),
        due_date: dayOf(7),
      },
      epic: epic
        ? { iid: epic.iid, title: epic.title, url: `/groups/${epic.group}/-/epics/${epic.iid}` }
        : null,
    };
  }

  // The merge requests of a project, the newest first: of a state unless it is `all`, of a source
  // branch or going to a target branch when one is named.
  private mergeRequestsOf(
    slug: string,
    search: URLSearchParams,
    authorization: string | undefined,
  ): FakeAnswer {
    const state = search.get('state') ?? 'all';
    const branch = search.get('source_branch');
    const destination = search.get('target_branch');
    // The open ones of the project, as the watch reads them: a read of each project.
    if (branch === null && destination === null && state === 'opened') {
      this.openReads.record('gitlab', [slug], authorization);
    }
    const found = this.mergeRequests
      .filter((each) => each.repo === slug)
      .filter((each) => state === 'all' || each.state === state)
      .filter((each) => branch === null || each.branch === branch)
      .filter((each) => destination === null || (each.destination ?? 'main') === destination)
      .sort((a, b) => b.createdOn.localeCompare(a.createdOn));
    return pageOf(
      found.map((each) => this.mergeRequestView(each)),
      search,
    );
  }

  private mergeRequest(slug: string, iid: number): FakeAnswer {
    const found = this.mergeRequests.find((each) => each.repo === slug && each.id === iid);
    return found ? ok(this.mergeRequestView(found)) : notFound('Merge Request');
  }

  // Merged by fast-forward, as many projects of GitLab merge: no merge commit, no squashed one.
  private mergeRequestView(mergeRequest: FakePullRequest): object {
    return {
      iid: mergeRequest.id,
      title: mergeRequest.title,
      state: mergeRequest.state,
      draft: false,
      source_branch: mergeRequest.branch,
      target_branch: mergeRequest.destination ?? 'main',
      source_project_id: mergeRequest.fork === undefined ? PROJECT_ID : FORK_ID,
      target_project_id: PROJECT_ID,
      author: FAKE_GITLAB_ACCOUNT,
      created_at: mergeRequest.createdOn,
      updated_at: mergeRequest.createdOn,
      merge_commit_sha: null,
      squash_commit_sha: null,
      sha: mergeRequest.headCommit,
    };
  }

  // The pipelines of a project, the newest first: of a commit when one is named.
  private pipelinesOf(slug: string, search: URLSearchParams): FakeAnswer {
    const sha = search.get('sha');
    const found = this.pipelines
      .filter((each) => each.project === slug && (sha === null || each.sha === sha))
      .sort((a, b) => b.id - a.id)
      .map((each) => ({
        id: each.id,
        iid: each.iid,
        project_id: 1,
        sha: each.sha,
        ref: 'main',
        status: each.status,
        source: each.source,
        web_url: `https://gitlab.com/${each.project}/-/pipelines/${each.id}`,
        created_at: '2026-11-25T10:00:00Z',
        updated_at: '2026-11-25T10:05:00Z',
      }));
    return pageOf(found, search);
  }

  // Who wrote a note a test added: an account of its own, never the member's.
  private authorOf(note: FakeComment): FakeGitLabAuthor {
    return { id: note.id, username: note.author, name: note.author };
  }

  // The fake's account, as the author of what GitLab writes itself on its behalf.
  private accountAuthor(): FakeGitLabAuthor {
    return {
      id: FAKE_GITLAB_ACCOUNT.id,
      username: FAKE_GITLAB_ACCOUNT.username,
      name: FAKE_GITLAB_ACCOUNT.name,
    };
  }

  // The discussions of a merge request: the note GitLab wrote itself, then each note a test added, a
  // discussion of its own.
  private discussionsOf(slug: string, iid: number, search: URLSearchParams): FakeAnswer {
    const written = this.notes
      .filter((each) => each.repo === slug && each.pullRequestId === iid)
      .map((each) => ({
        id: `discussion-${each.id}`,
        individual_note: true,
        notes: [
          {
            id: each.id,
            type: null,
            body: each.content,
            author: this.authorOf(each),
            created_at: each.createdOn,
            system: false,
            resolvable: false,
            resolved: null,
            position: null,
          },
        ],
      }));
    const system = {
      id: 'discussion-system',
      individual_note: true,
      notes: [
        {
          id: SYSTEM_NOTE_ID + iid,
          type: null,
          body: 'added 1 commit',
          author: this.accountAuthor(),
          created_at: new Date().toISOString(),
          system: true,
          resolvable: false,
          resolved: null,
          position: null,
        },
      ],
    };
    return pageOf([system].concat(written), search);
  }
}
