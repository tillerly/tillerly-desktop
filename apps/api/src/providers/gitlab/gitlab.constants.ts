import type { RemoteShape } from '../../common/common.interface';
import type { CatalogueAgentMcp, CatalogueConnector } from '../../connectors/connectors.interface';

export const GITLAB_CONNECTOR_KEY = 'gitlab';
// What a resolver's prompt calls the code host its repository is on.
export const GITLAB_NAME = 'GitLab';

// gitlab.com's REST API.
export const GITLAB_DEFAULT_API_URL = 'https://gitlab.com/api/v4';
// The REST API's path under a GitLab's address, which its GraphQL API's replaces.
export const GITLAB_REST_PATH = /\/api\/v4$/;
export const GITLAB_GRAPHQL_PATH = '/api/graphql';
// The header GitLab names the next page of a list in; empty or absent on the last page.
export const GITLAB_NEXT_PAGE_HEADER = 'x-next-page';
// The page a list read by its pages begins at: GitLab counts them from 1.
export const GITLAB_FIRST_PAGE = 1;
// The status a GraphQL query GitLab refused is said with: GitLab answers it 200, with its errors.
export const GITLAB_QUERY_REFUSED_STATUS = 400;
// The site of gitlab.com, where a merge request is read.
export const GITLAB_SITE_URL = 'https://gitlab.com';
// GitLab CI's configuration, at the root of a repository: where a resolver looks for the checks of
// the code.
export const GITLAB_CI_CONFIG_FILES: readonly string[] = ['.gitlab-ci.yml'];
// A gitlab.com remote (D164): its host, `altssh.gitlab.com` read as it, and a project by its path, of
// two segments or more — a project may be in a group of a group.
export const GITLAB_REMOTE: RemoteShape = {
  host: 'gitlab.com',
  path: /^(?:[^/\s]+\/)+[^/\s]+$/,
};

// Only a 401 refuses the token: a 403 is a permission a fine-grained token lacks on one project, and a
// 429 the rate limit.
export const GITLAB_REFUSED_STATUSES: readonly number[] = [401];
export const GITLAB_UNAUTHORIZED_STATUS = 401;
export const GITLAB_FORBIDDEN_STATUS = 403;
export const GITLAB_NOT_FOUND_STATUS = 404;
export const GITLAB_RATE_LIMIT_STATUS = 429;
// The visibility of a project only its members see, and the lowest access level that pushes to one
// (Developer): whose notes are heard in a project anyone sees (D212).
export const GITLAB_PRIVATE = 'private';
export const GITLAB_DEVELOPER = 30;
// The statuses of a failure that is the whole read's, never one project's: the token refused, the
// rate limit reached. A failure with no status — GitLab not reached, no usable token — is one too.
export const GITLAB_WHOLE_READ_STATUSES: readonly number[] = [
  GITLAB_UNAUTHORIZED_STATUS,
  GITLAB_RATE_LIMIT_STATUS,
];
// A second, in the milliseconds a date is made of: the rate limit's reset is said in seconds.
export const GITLAB_SECOND_MS = 1000;

// GitLab's MCP server: what the agents write issues through, with the member's own token — a
// fine-grained token with the MCP tool resource and Execute; a legacy, project or group access token
// is refused (403, `insufficient_scope`), and so is any token while no top-level group of the member
// allows it (Settings › General › MCP client access › Allow connection to GitLab, on by default). It
// is `/mcp` under the REST API's URL, the card's (D166): `https://gitlab.com/api/v4/mcp`, which the
// connection test asks for its tools. Only the toolsets named in its header are opened: `work_items`
// for the issues, their notes and their links, `core` for the token's account and the labels, `ci` for
// a red pipeline's jobs and logs. A session may call only the tools it is granted (D87), so
// `core`'s `save_project` and `ci`'s `save_pipeline` are never among them.
export const GITLAB_MCP: CatalogueAgentMcp = {
  base: 'connector_url',
  url: '/mcp',
  headers: { 'X-Gitlab-Enabled-Mcp-Server-Toolsets': 'core,work_items,ci' },
};

// GitLab, with a member's one fine-grained personal access token: this service reads the
// projects' code host, the issues of the projects whose Tickets are on it and their pipelines, and the
// agents write those issues and read a red pipeline's logs through GitLab's MCP server with the same
// token.
export const GITLAB_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: GITLAB_CONNECTOR_KEY,
    name: GITLAB_NAME,
    description:
      "Projects, pull requests, issues and pipelines, for this service and the agents: this service reads the pull requests of your projects, their review comments, their pipelines and the issues of the projects whose Tickets are on GitLab, read-only, and the agents write those issues and read a red pipeline's logs through GitLab's MCP server, with the same fine-grained personal access token, whose permissions the steps below name.",
    kind: 'api',
    authMode: 'credential',
    authScheme: 'bearer',
    url: GITLAB_DEFAULT_API_URL,
    harnessServerName: null,
    tracker: 'gitlab',
    minimumTools: null,
  },
  guidance: {
    credentialHelp: 'gitlab',
    harnessHelp: null,
    // Its card shows its URL read-only, as the service it is: gitlab.com only for now (D162); the
    // agents' MCP server is under it (D166).
    apiUrlExample: 'gitlab',
    ticketsKey: 'projectPath',
  },
  group: 'code_host',
  agentMcp: GITLAB_MCP,
};
