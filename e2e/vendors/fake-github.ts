import {
  FAKE_BRANCHES,
  FAKE_GITHUB_ACCOUNT,
  FAKE_GITHUB_ISSUES,
  FAKE_GITHUB_REPOSITORIES,
  REFUSED_TOKEN,
} from './vendors.constants';
import type {
  FakeAnswer,
  FakeComment,
  FakeGitHubIssue,
  FakePullRequest,
  FakeWorkflowRun,
} from './vendors.interface';
import type { OpenReads } from './open-reads';

// When the fake repositories were last updated: one minute apart, the first the newest.
const NEWEST = Date.parse('2026-11-01T12:00:00Z');
const minutesBefore = (index: number): string => new Date(NEWEST - index * 60_000).toISOString();

const ok = (data: object): FakeAnswer => ({ status: 200, body: { data } });

type Variables = Record<string, string | number | null | undefined>;

interface GraphQlBody {
  query?: string;
  variables?: Variables;
}

// GitHub's GraphQL API as the GitHubClient and the GitHubIssuesClient read it, with the
// fake's repositories, pull requests, conversation comments and issues: enough for the connection
// test, the import, the pull request sync, the review listener, the Builder's list and Start; and its
// REST API's workflow runs (answerRest). A query is known by what it selects; a repository the fake does not
// have is null with a NOT_FOUND error, as GitHub answers.
export class FakeGitHub {
  constructor(private readonly openReads: OpenReads) {}

  // A branch's ref by its full name, or none: the fake's branches are main and release/01 to /59.
  private refOf(qualifiedName: string): { name: string } | null {
    const name = qualifiedName.replace(/^refs\/heads\//, '');
    return FAKE_BRANCHES.includes(name) ? { name } : null;
  }

  private pullRequests: FakePullRequest[] = [];
  private comments: FakeComment[] = [];
  private runs: FakeWorkflowRun[] = [];

  reset(): void {
    this.pullRequests = [];
    this.comments = [];
    this.runs = [];
  }

  putRun(run: FakeWorkflowRun): void {
    this.runs = this.runs
      .filter((each) => each.repo !== run.repo || each.id !== run.id)
      .concat(run);
  }

  // GitHub's REST API as the GitHubActionsClient reads it: the workflow runs of a repository, on
  // one commit when head_sha says which; a repository the fake does not have is a 404.
  answerRest(path: string, params: URLSearchParams, authorization: string | undefined): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { message: 'Bad credentials' } };
    }
    const runsOf = /^\/repos\/([^/]+)\/([^/]+)\/actions\/runs$/.exec(path);
    const slug = runsOf ? this.slugOf(runsOf[1], runsOf[2]) : '';
    if (!FAKE_GITHUB_REPOSITORIES.includes(slug)) {
      return { status: 404, body: { message: 'Not Found' } };
    }
    const headSha = params.get('head_sha');
    return {
      status: 200,
      body: {
        workflow_runs: this.runs
          .filter((run) => run.repo === slug && (headSha === null || run.headSha === headSha))
          .map((run) => this.runView(run)),
      },
    };
  }

  putPullRequest(pullRequest: FakePullRequest): void {
    this.pullRequests = this.pullRequests
      .filter((each) => each.repo !== pullRequest.repo || each.id !== pullRequest.id)
      .concat(pullRequest);
  }

  addComment(comment: FakeComment): void {
    this.comments = this.comments.concat(comment);
  }

  answer(path: string, authorization: string | undefined, body: GraphQlBody): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { message: 'Bad credentials' } };
    }
    if (path !== '/graphql') {
      return { status: 404, body: { message: 'Not Found' } };
    }
    const query = body.query ?? '';
    const variables = body.variables ?? {};
    const routes: [RegExp, () => FakeAnswer][] = [
      [/search\(query/, () => this.searchIssues(String(variables.q ?? ''))],
      // An issue's comments, never a pull request's (whose query reads its reviewThreads).
      [
        /issue\(number[\s\S]*comments\(last/,
        () => this.withRepository(variables, () => ({ issue: this.issueComments() })),
      ],
      [/issue\(number/, () => this.issue(variables)],
      [
        /milestones\(states/,
        () => this.withRepository(variables, () => ({ milestones: { nodes: [] } })),
      ],
      [/r0: repository/, () => this.openPullRequestsOf(variables, authorization)],
      [/viewer \{\s*repositories/, () => this.repositories(variables)],
      [/viewer \{ login/, () => ok({ viewer: FAKE_GITHUB_ACCOUNT })],
      [/reviewThreads/, () => this.commentsOf(variables)],
      [
        /pullRequests\(first: 1\)/,
        () => this.withRepository(variables, () => ({ pullRequests: { totalCount: 0 } })),
      ],
      [/pullRequests\(headRefName/, () => this.ofBranch(variables)],
      // One branch by its full ref (D136): the fake Bitbucket's branches, the same in every repository.
      [
        /ref\(qualifiedName/,
        () =>
          this.withRepository(variables, () => ({
            ref: this.refOf(String(variables.qualifiedName)),
          })),
      ],
      [/pullRequest\(number/, () => this.pullRequest(variables)],
      [
        /object\(expression/,
        () =>
          this.withRepository(variables, () => ({
            object: { oid: String(variables.expression).padEnd(40, '0') },
          })),
      ],
      [/nameWithOwner/, () => this.withRepository(variables, (slug) => this.repositoryView(slug))],
    ];
    return (
      routes.find(([pattern]) => pattern.test(query))?.[1]() ?? {
        status: 200,
        body: { errors: [{ message: 'The fake GitHub does not know this query' }] },
      }
    );
  }

  // A bearer token, as the github connector sends it.
  private accepts(authorization: string | undefined): boolean {
    const [scheme, token] = (authorization ?? '').split(' ');
    return scheme === 'Bearer' && token !== undefined && token !== '' && token !== REFUSED_TOKEN;
  }

  private slugOf(owner: unknown, name: unknown): string {
    return `${String(owner)}/${String(name)}`;
  }

  private withRepository(variables: Variables, read: (slug: string) => object): FakeAnswer {
    const slug = this.slugOf(variables.owner, variables.name);
    return FAKE_GITHUB_REPOSITORIES.includes(slug)
      ? ok({ repository: read(slug) })
      : {
          status: 200,
          body: {
            data: { repository: null },
            errors: [
              { type: 'NOT_FOUND', message: `Could not resolve ${slug}`, path: ['repository'] },
            ],
          },
        };
  }

  private repositoryView(slug: string): object {
    const index = FAKE_GITHUB_REPOSITORIES.indexOf(slug);
    return {
      nameWithOwner: slug,
      name: slug.split('/')[1],
      updatedAt: minutesBefore(index),
      defaultBranchRef: { name: 'main' },
    };
  }

  // The fake's repositories in one page: fewer than a page of the import.
  private repositories(variables: Variables): FakeAnswer {
    return ok({
      viewer: {
        repositories: {
          nodes: variables.after
            ? []
            : FAKE_GITHUB_REPOSITORIES.map((slug) => this.repositoryView(slug)),
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      },
    });
  }

  // The open ones of several repositories, in one query: the watch's one read of the owner's.
  private openPullRequestsOf(variables: Variables, authorization: string | undefined): FakeAnswer {
    const aliases = Object.keys(variables)
      .filter((name) => /^o\d+$/.test(name))
      .map((name) => Number(name.slice(1)));
    this.openReads.record(
      'github',
      aliases.map((index) => this.slugOf(variables[`o${index}`], variables[`n${index}`])),
      authorization,
    );
    const data = Object.fromEntries(
      aliases.map((index) => {
        const slug = this.slugOf(variables[`o${index}`], variables[`n${index}`]);
        return [
          `r${index}`,
          FAKE_GITHUB_REPOSITORIES.includes(slug)
            ? {
                pullRequests: {
                  nodes: this.pullRequests
                    .filter((each) => each.repo === slug && each.state === 'OPEN')
                    .map((each) => this.pullRequestView(each)),
                },
              }
            : null,
        ];
      }),
    );
    return ok(data);
  }

  private ofBranch(variables: Variables): FakeAnswer {
    return this.withRepository(variables, (slug) => ({
      pullRequests: {
        nodes: this.pullRequests
          .filter((each) => each.repo === slug && each.branch === variables.branch)
          .sort((a, b) => b.createdOn.localeCompare(a.createdOn))
          .map((each) => this.pullRequestView(each)),
      },
    }));
  }

  private pullRequest(variables: Variables): FakeAnswer {
    return this.withRepository(variables, (slug) => ({
      pullRequest:
        this.pullRequests
          .filter((each) => each.repo === slug && each.id === variables.number)
          .map((each) => this.pullRequestView(each))[0] ?? null,
    }));
  }

  // The conversation's comments; no review and no thread.
  private commentsOf(variables: Variables): FakeAnswer {
    return this.withRepository(variables, (slug) => ({
      pullRequest: {
        comments: {
          nodes: this.comments
            .filter((each) => each.repo === slug && each.pullRequestId === variables.number)
            .map((each) => ({
              databaseId: each.id,
              body: each.content,
              createdAt: each.createdOn,
              author: { login: each.author, databaseId: null },
            })),
        },
        reviews: { nodes: [] },
        reviewThreads: { nodes: [] },
      },
    }));
  }

  // The issues a search names: those of its repositories, open, with its label, as GitHub's search
  // answers them; a repository the fake does not have refuses the search, as GitHub does.
  private searchIssues(q: string): FakeAnswer {
    const repos = Array.from(q.matchAll(/repo:(\S+)/g), ([, repo]) => repo);
    const unknown = repos.filter((repo) => !FAKE_GITHUB_REPOSITORIES.includes(repo));
    if (unknown.length > 0) {
      return {
        status: 200,
        body: {
          data: null,
          errors: [
            {
              type: 'INVALID',
              message: `The listed users and repositories cannot be searched: ${unknown.join(', ')}`,
            },
          ],
        },
      };
    }
    const label = /label:"([^"]*)"/.exec(q)?.[1];
    const nodes = FAKE_GITHUB_ISSUES.filter(
      (issue) =>
        repos.includes(issue.repo) && (label === undefined || issue.labels.includes(label)),
    ).map((issue) => this.issueView(issue));
    return ok({ search: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } });
  }

  private issue(variables: Variables): FakeAnswer {
    return this.withRepository(variables, (slug) => ({
      issue:
        FAKE_GITHUB_ISSUES.filter(
          (each) => each.repo === slug && each.number === variables.number,
        ).map((each) => this.issueDetailView(each))[0] ?? null,
      milestones: { nodes: [] },
    }));
  }

  // No comment on any issue.
  private issueComments(): object {
    return { comments: { nodes: [] } };
  }

  private issueView(issue: FakeGitHubIssue): object {
    const parent = FAKE_GITHUB_ISSUES.find(
      (each) => each.repo === issue.repo && each.number === issue.parent,
    );
    return {
      number: issue.number,
      title: issue.title,
      state: 'OPEN',
      updatedAt: issue.updated,
      repository: { nameWithOwner: issue.repo },
      issueType: null,
      assignees: {
        nodes: issue.assignedToMe
          ? [
              {
                login: FAKE_GITHUB_ACCOUNT.login,
                databaseId: FAKE_GITHUB_ACCOUNT.databaseId,
                name: 'E2E Developer',
              },
            ]
          : [],
      },
      labels: { nodes: issue.labels.map((name) => ({ name })) },
      milestone: null,
      parent: parent
        ? { number: parent.number, title: parent.title, repository: { nameWithOwner: parent.repo } }
        : null,
      subIssuesSummary: { total: issue.subIssues },
    };
  }

  // An issue with its body, as the tracker's detail reads it.
  private issueDetailView(issue: FakeGitHubIssue): object {
    return Object.fromEntries(
      Object.entries(this.issueView(issue)).concat([['body', `The body of ${issue.title}.`]]),
    );
  }

  private runView(run: FakeWorkflowRun): object {
    return {
      id: run.id,
      path: run.path,
      run_number: run.runNumber,
      head_sha: run.headSha,
      status: run.status,
      conclusion: run.conclusion,
      html_url: `https://github.com/${run.repo}/actions/runs/${run.id}`,
      run_started_at: '2026-11-11T10:00:00Z',
      updated_at: '2026-11-11T10:05:00Z',
    };
  }

  private pullRequestView(pullRequest: FakePullRequest): object {
    return {
      number: pullRequest.id,
      title: pullRequest.title,
      state: pullRequest.state,
      headRefName: pullRequest.branch,
      baseRefName: 'main',
      headRefOid: pullRequest.headCommit.padEnd(40, '0'),
      author: { login: FAKE_GITHUB_ACCOUNT.login, databaseId: FAKE_GITHUB_ACCOUNT.databaseId },
      createdAt: pullRequest.createdOn,
      updatedAt: pullRequest.createdOn,
      mergeCommit: pullRequest.state === 'MERGED' ? { oid: 'f'.repeat(40) } : null,
    };
  }
}
