// What the fake vendors hold, as the tests set it through /_control: a code host's pull requests and
// their comments.
export interface FakePullRequest {
  repo: string;
  id: number;
  title: string;
  branch: string;
  // The code host's own word: Bitbucket's OPEN, MERGED, DECLINED or SUPERSEDED; GitHub's OPEN, MERGED
  // or CLOSED; GitLab's opened, merged, closed or locked.
  state: string;
  createdOn: string;
  headCommit: string;
  // The branch it goes to: main unless the test says otherwise (D136).
  destination?: string;
  // The repository its branch is in, when it is a fork of this one: its own unless the test says so
  // (D212).
  fork?: string;
}

// A comment on a pull request; on the fake GitHub, on an issue too, by its number, which no pull
// request of its repository has.
export interface FakeComment {
  repo: string;
  pullRequestId: number;
  id: number;
  content: string;
  author: string;
  createdOn: string;
}

// An issue of the fake Jira: what the Builder lists and Start reads of it.
export interface FakeIssue {
  key: string;
  summary: string;
  projectKey: string;
  labels: string[];
  updated: string;
  // Assigned to the fake account, the member's on the fake Jira.
  assignedToMe: boolean;
}

// An issue of the fake GitHub: open, in no milestone; an epic has sub-issues.
export interface FakeGitHubIssue {
  repo: string;
  number: number;
  title: string;
  labels: string[];
  subIssues: number;
  parent: number | null;
  updated: string;
  // Assigned to the fake GitHub's account, the member's there: open and assigned, in progress.
  assignedToMe: boolean;
}

// Who wrote a note of the fake GitLab: its account's id, username and name.
export interface FakeGitLabAuthor {
  id: number;
  username: string;
  name: string;
}

// An issue of the fake GitLab: its project, its number in it, and the epic of its project's
// group it is under, by its number, or none.
export interface FakeGitLabIssue {
  project: string;
  iid: number;
  title: string;
  state: 'opened' | 'closed';
  labels: readonly string[];
  epicIid: number | null;
}

// An epic of the fake GitLab: a group's work item of type Epic.
export interface FakeGitLabEpic {
  group: string;
  iid: number;
  title: string;
  updatedAt: string;
}

// A search of the fake Jira, the body of POST /rest/api/3/search/jql: only its JQL.
export interface FakeJiraSearch {
  jql?: string;
}

// A GraphQL query as the fake GitLab reads it: only the epics'.
export interface FakeGitLabQuery {
  query?: string;
  variables?: { group?: string; search?: string | null };
}

// A workflow run of the fake GitHub, on a commit of a repository: GitHub's own status and, once
// completed, its conclusion.
export interface FakeWorkflowRun {
  repo: string;
  id: number;
  path: string;
  runNumber: number;
  headSha: string;
  status: string;
  conclusion: string | null;
}

// A pipeline of the fake GitLab, on a commit of a project: GitLab's own status, and what
// started it.
export interface FakePipeline {
  project: string;
  id: number;
  iid: number;
  sha: string;
  status: string;
  source: string;
}

// A build of the fake Buildkite, on a commit: Buildkite's own state, and the git remote its pipeline
// declares, as the pipeline's settings write it.
export interface FakeBuild {
  id: string;
  pipeline: string;
  repository: string;
  number: number;
  commit: string;
  state: string;
}

// The answer of a fake vendor: a status and a JSON body.
export interface FakeAnswer {
  status: number;
  body: object;
  // GitLab's `x-next-page`, for a page of its lists.
  headers?: Record<string, string>;
}

// A JSON-RPC message an MCP client sends GitLab's MCP server (D166): a request has an id, a
// notification none; `initialize` names the protocol's version the client speaks.
export interface FakeMcpMessage {
  jsonrpc: string;
  id?: number | string;
  method: string;
  params?: { protocolVersion?: string };
}

// One read of the open pull requests of some repositories on a fake code host, with a print of the
// credential it was made with: the pull request watch reads each owner's once a tick (D192).
export interface FakeOpenRead {
  codeHost: string;
  repos: string[];
  credential: string;
  at: number;
}
