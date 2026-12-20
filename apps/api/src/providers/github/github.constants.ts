import type { RemoteShape } from '../../common/common.interface';
import { OWNER_AND_NAME_PATH } from '../../connectors/code-hosts/code-hosts.constants';
import type { CatalogueAgentMcp, CatalogueConnector } from '../../connectors/connectors.interface';

export const GITHUB_CONNECTOR_KEY = 'github';
// What a resolver's prompt calls the code host its repository is on.
export const GITHUB_NAME = 'GitHub';

// github.com's API: the GraphQL endpoint is under it.
export const GITHUB_DEFAULT_API_URL = 'https://api.github.com';
// The site of github.com, where a pull request or an issue is read.
export const GITHUB_SITE_URL = 'https://github.com';
// GitHub Actions' workflows, in a repository: where a resolver looks for the checks of the code.
export const GITHUB_CI_CONFIG_FILES: readonly string[] = ['.github/workflows/'];
// A github.com remote (D164): its host, `ssh.github.com` read as it, and a repository by its owner and
// its name.
export const GITHUB_REMOTE: RemoteShape = { host: 'github.com', path: OWNER_AND_NAME_PATH };

// GitHub's remote MCP server: what the agents write issues and read workflow runs
// through, with the member's own token. Only the toolsets named in X-MCP-Toolsets are opened — a path
// opens one only —: issues, context for get_me, the account an issue is assigned to, and
// actions for a Fix the build session. A session may call only the tools it is granted (D87).
// Its address is its own, not under the REST API's URL (D166).
export const GITHUB_MCP: CatalogueAgentMcp = {
  base: 'none',
  url: 'https://api.githubcopilot.com/mcp/',
  headers: { 'X-MCP-Toolsets': 'issues,context,actions' },
};
// Only a 401 refuses the token: a 403 is a permission the token lacks on one repository, or the rate
// limit.
export const GITHUB_REFUSED_STATUSES: readonly number[] = [401];

// GitHub's error type of a GraphQL query refused by the rate limit.
export const GITHUB_RATE_LIMITED = 'RATE_LIMITED';
// The status a rate limit is said with, whatever GitHub answered it with.
export const GITHUB_RATE_LIMIT_STATUS = 429;
export const GITHUB_NOT_FOUND_STATUS = 404;

// What GitHub answers of who may write in a repository, and is heard in a public one (D212).
export const GITHUB_WRITE_PERMISSIONS: readonly string[] = ['admin', 'write'];
// Whether a repository is private (or internal), which says whose comments are heard there.
export const GITHUB_REPOSITORY_AUDIENCE_QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) { isPrivate }
}`;

// GitHub's type of an author that is no person: an integration (GitHub Actions, an app).
export const GITHUB_BOT_TYPE = 'Bot';
// The status a GraphQL error is said with, by its type: a repository the token may not read fails
// alone (VendorFailureUtils), as a REST answer of that status would.
export const GITHUB_ERROR_STATUSES: Readonly<Record<string, number>> = {
  NOT_FOUND: GITHUB_NOT_FOUND_STATUS,
  FORBIDDEN: 403,
  [GITHUB_RATE_LIMITED]: GITHUB_RATE_LIMIT_STATUS,
};
// A GraphQL error of a type GitHub does not name, or of none: the query was wrong.
export const GITHUB_QUERY_REFUSED_STATUS = 400;

// GitHub, with a member's one fine-grained token: this service reads the projects' code
// host, the issues of the projects whose Tickets are on it and the workflow runs of their pull
// requests, and the agents write those issues and read a red run's logs through GitHub's MCP server
// with the same token — no card of its own for the server.
export const GITHUB_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: GITHUB_CONNECTOR_KEY,
    name: GITHUB_NAME,
    description:
      "Repositories, pull requests, issues and workflow runs, for this service and the agents: this service reads the pull requests, their review comments, their workflow runs and the issues of the projects whose Tickets are on GitHub, read-only, and the agents write those issues and read a red run's logs through GitHub's MCP server. Create one fine-grained personal access token for the repositories of your projects: Contents, Metadata, Pull requests and Actions read-only, Issues read and write.",
    kind: 'api',
    authMode: 'credential',
    authScheme: 'bearer',
    url: GITHUB_DEFAULT_API_URL,
    harnessServerName: null,
    tracker: 'github',
    minimumTools: null,
  },
  guidance: {
    credentialHelp: 'github',
    harnessHelp: null,
    // Its card shows its URL read-only, as the service it is: github.com.
    apiUrlExample: 'github',
    ticketsKey: 'repository',
  },
  group: 'code_host',
  agentMcp: GITHUB_MCP,
};
