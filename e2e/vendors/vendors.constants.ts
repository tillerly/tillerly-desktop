import type {
  FakeGitHubIssue,
  FakeGitLabEpic,
  FakeGitLabIssue,
  FakeIssue,
} from './vendors.interface';

// The Bitbucket Cloud the tests point the bitbucket connector at: its API under this path of the
// fake vendors' server.
export const BITBUCKET_PATH = '/bitbucket/2.0';

// The Jira site the tests point the jira connector at: Jira Cloud's API under this path of the fake
// vendors' server.
export const JIRA_PATH = '/jira';

// The github.com the tests point the github connector at: GitHub's API under this path of the fake
// vendors' server, its GraphQL endpoint at /graphql.
export const GITHUB_PATH = '/github';

// The gitlab.com the tests point the gitlab connector at: GitLab's REST API under this path of the fake
// vendors' server.
export const GITLAB_PATH = '/gitlab/api/v4';
// Its GraphQL API, beside the REST API as on gitlab.com: the groups' epics are read there.
export const GITLAB_GRAPHQL_PATH = '/gitlab/api/graphql';
// Its MCP server, under the REST API as on gitlab.com, where the connection test asks for its tools
// (D166).
export const GITLAB_MCP_PATH = `${GITLAB_PATH}/mcp`;
// A legacy personal access token: the fake GitLab's REST API takes it, its MCP server refuses it with a
// 403, as gitlab.com refuses any token but a fine-grained one with Execute on MCP tool (D166).
export const LEGACY_GITLAB_TOKEN = 'glpat-legacy-e2e-token';
// The tools the fake GitLab's MCP server lists, a few of the toolsets the agents are given.
export const FAKE_GITLAB_MCP_TOOLS: readonly string[] = [
  'get_user',
  'get_work_item',
  'save_work_item',
  'list_pipelines',
  'get_job',
];

// The Buildkite organization the tests point the buildkite connector at: Buildkite's API under this
// path of the fake vendors' server, as its card's URL names an organization.
export const BUILDKITE_PATH = '/buildkite/v2/organizations/acme';

// The token the fake Bitbucket refuses with a 401, as Bitbucket refuses a wrong one; any other works.
export const REFUSED_TOKEN = 'refused-token';

// The issues of the fake Jira, all open: one of the tracker project ACME with the label team-acme,
// which the Builder's tests start (D132); one of the tracker project BRCH, which a test starts on an
// existing branch (D136), in a project no other spec imports; one of the tracker project LEFT, whose
// Builder plan a failed cancel left, which a test starts again.
export const FAKE_ISSUES: readonly FakeIssue[] = [
  {
    key: 'ACME-101',
    summary: 'Show the fee on the summary',
    projectKey: 'ACME',
    labels: ['team-acme'],
    updated: '2026-11-01T12:00:00.000+0000',
    // The member's on Jira: Mine on the Builder lists it beside their issues of GitHub.
    assignedToMe: true,
  },
  {
    key: 'BRCH-7',
    summary: 'Continue the refund work already on its branch',
    projectKey: 'BRCH',
    labels: ['team-brch'],
    updated: '2026-11-01T12:00:00.000+0000',
    assignedToMe: false,
  },
  {
    key: 'LEFT-3',
    summary: 'Start again what a failed cancel left',
    projectKey: 'LEFT',
    labels: ['team-left'],
    updated: '2026-11-01T12:00:00.000+0000',
    assignedToMe: false,
  },
];

// The repositories the fake GitHub's token reads.
export const FAKE_GITHUB_REPOSITORIES: readonly string[] = [
  'acme/shop',
  'acme/ledger',
  'acme/storefront',
  // The GitHub Actions spec's: a pull request whose workflow run fails.
  'acme/checkout',
  // The Issues repository left empty, and one naming a repository GitHub does not show: each its
  // own project, no other spec imports them.
  'acme/catalog',
  'acme/payments',
  // The one anyone sees, where strangers comment and open pull requests from forks (D212). Its name
  // holds no other's: a spec finds a project's row by its name, whole or not.
  'acme/bazaar',
];
// The repositories of the fake GitHub anyone sees; every other one of the fakes' is private.
export const FAKE_PUBLIC_REPOSITORIES: readonly string[] = ['acme/bazaar'];
// Who may write in them; anyone else only reads, as GitHub answers of who it knows no more.
export const FAKE_GITHUB_WRITERS: readonly string[] = ['a-maintainer'];

// The issues of the fake GitHub, all open: an epic of acme/storefront — a repository no other
// spec imports — with the label tillerly, and a ticket under it, which the tests start.
export const FAKE_GITHUB_ISSUES: readonly FakeGitHubIssue[] = [
  {
    repo: 'acme/storefront',
    number: 10,
    title: 'Checkout in one page',
    labels: ['tillerly'],
    subIssues: 1,
    parent: null,
    updated: '2026-11-01T12:00:00Z',
    assignedToMe: false,
  },
  {
    repo: 'acme/storefront',
    number: 12,
    title: 'Show the cart total with its fees',
    labels: ['tillerly'],
    subIssues: 0,
    parent: 10,
    updated: '2026-11-01T13:00:00Z',
    assignedToMe: false,
  },
  // An issue of acme/catalog, without a label: its project's Tickets name no Issues repository, and
  // read its own.
  {
    repo: 'acme/catalog',
    number: 3,
    title: 'Sort the catalogue by price',
    labels: [],
    subIssues: 0,
    parent: null,
    updated: '2026-11-01T14:00:00Z',
    // The member's on GitHub: an id of another tracker than Jira's.
    assignedToMe: true,
  },
];

// The projects the fake GitLab's token reads: in a group of a group, as GitLab nests them, and
// one in a group alone, then archived ones no spec imports, the least recently active, up to fifty —
// one page of the import's list exactly, the API asking fifty a page (`CODE_HOST_REPOSITORY_PAGE`).
export const FAKE_GITLAB_PROJECTS: readonly string[] = [
  'acme/platform/billing',
  'acme/platform/refunds',
  'acme/toolbox',
  'acme/platform/payouts',
  'acme/platform/settlements',
].concat(Array.from({ length: 45 }, (_, index) => `acme/archive/old-${index + 1}`));

// The issues of the fake GitLab, all of acme/platform/payouts, whose Tickets are its own issues
// with the label tillerly: #12 open, under its group's epic acme/platform&5 and in the current
// iteration; #13 closed; #14 open with no label.
export const FAKE_GITLAB_ISSUES: readonly FakeGitLabIssue[] = [
  {
    project: 'acme/platform/payouts',
    iid: 12,
    title: 'Refund a partial capture',
    state: 'opened',
    labels: ['tillerly'],
    epicIid: 5,
  },
  {
    project: 'acme/platform/payouts',
    iid: 13,
    title: 'Retire the old cart',
    state: 'closed',
    labels: ['tillerly'],
    epicIid: null,
  },
  {
    project: 'acme/platform/payouts',
    iid: 14,
    title: 'Not for the agents',
    state: 'opened',
    labels: [],
    epicIid: null,
  },
];

// The open epics of the fake GitLab's groups: work items of type Epic, answered in this order,
// the group above's updated last, so the tracker's own order is what puts it first.
export const FAKE_GITLAB_EPICS: readonly FakeGitLabEpic[] = [
  { group: 'acme/platform', iid: 5, title: 'Checkout redesign', updatedAt: '2026-11-20T10:00:00Z' },
  { group: 'acme', iid: 2, title: 'Payments platform', updatedAt: '2026-11-22T10:00:00Z' },
];

// The account of every token the fake GitLab accepts.
export const FAKE_GITLAB_ACCOUNT = {
  id: 4343,
  username: 'e2e-developer',
  name: 'A developer',
} as const;

// The account of every token the fake GitHub accepts.
export const FAKE_GITHUB_ACCOUNT = { login: 'e2e-developer', databaseId: 4242 } as const;

// The account of every token the fake Bitbucket and the fake Jira accept.
export const FAKE_ACCOUNT = { uuid: '{e2e-developer}', account_id: 'e2e-developer' } as const;

// The repositories the fake account reads: more than one page of the import (50), so that Load more
// has a second; the workspace is acme's.
export const FAKE_REPOSITORIES = Array.from(
  { length: 60 },
  (_, index) => `acme/service-${String(index + 1).padStart(2, '0')}`,
);

// The branches of every fake repository: main, then more than one page of the base branch's picker
// (50), the most recently committed first.
export const FAKE_BRANCHES = ['main'].concat(
  Array.from({ length: 59 }, (_, index) => `release/${String(index + 1).padStart(2, '0')}`),
);

// The control of the fake vendors, for the tests: never a path of a vendor.
export const CONTROL_PATH = '/_control';

// The feed of Tillerly Desktop's updates the Runner app's spec points the app at (--update-feed):
// electron-updater's generic provider, its latest-mac.yml and latest-linux.yml saying this version,
// newer than any the repository builds — and than Electron's own, which an application not installed
// says as its version —, so the app offers to download it; the spec never downloads it.
export const UPDATES_PATH = '/updates';
export const FAKE_DESKTOP_LATEST = '99.0.0';

// A control plane that no longer supports the Tillerly Desktop under test (D173, D181): the
// stack's API never answers a 426 (no version of the application is released, so it has no
// minimum), so a spec points the application's --url at this path of the fake vendors' server,
// which refuses every /api request of a Tillerly Desktop as the API's minimum would — its minimum
// the version the feed offers. Its words are the protocol's, which the end-to-end tests may not
// import (`npm run boundaries`): DESKTOP_HEADERS.client, DESKTOP_CLIENT_PREFIX,
// DESKTOP_UPDATE_REQUIRED and its status.
export const OUTDATED_CONTROL_PLANE_PATH = '/outdated-control-plane';
export const DESKTOP_CLIENT_HEADER = 'tillerly-client';
export const DESKTOP_CLIENT_PREFIX = 'desktop/';
export const UPDATE_REQUIRED = { status: 426, code: 'UPDATE_REQUIRED' } as const;

// Anthropic's API, which the API tests a harness's API key against (TILLERLY_HARNESS_API_URL, D216):
// its models listed for the key it accepts, a 401 for any other, as Anthropic answers a wrong key.
export const ANTHROPIC_PATH = '/anthropic';
export const ANTHROPIC_MODELS_PATH = `${ANTHROPIC_PATH}/v1/models`;
export const ANTHROPIC_ACCEPTED_KEY = 'sk-ant-e2e-accepted-key';
