import type { ConnectorPlugin } from '../../connectors/connector-plugin.interface';
import { GitHubActionsClient } from './ci/github-actions.client';
import { GitHubActionsMapper } from './ci/github-actions.mapper';
import { GitHubClient } from './code-host/github.client';
import { GitHubMapper } from './code-host/github.mapper';
import { GitHubCursorUtils } from './code-host/utils/github-cursor.utils';
import { GitHubQueryUtils } from './code-host/utils/github-query.utils';
import { GITHUB_CONNECTOR } from './github.constants';
import { GitHubIssuesClient } from './tracker/github-issues.client';
import { GITHUB_TICKETS } from './tracker/github-issues.constants';
import { GitHubIssuesMapper } from './tracker/github-issues.mapper';
import { GitHubIssueKeyUtils } from './tracker/utils/github-issue-key.utils';
import { GitHubIssueSearchUtils } from './tracker/utils/github-issue-search.utils';
import { GitHubMilestonesUtils } from './tracker/utils/github-milestones.utils';
import { GitHubFailureUtils } from './utils/github-failure.utils';
import { GitHubApiUtils } from './utils/github-api.utils';
import { GitHubAudienceUtils } from './utils/github-audience.utils';
import { GitHubFailureStrategy } from './github-failure.strategy';

// GitHub, one account and one fine-grained token for its products (D129):
// github.com, the projects' code host, read-only, through the CodeHost port; GitHub Issues, the
// ticket tracker of the projects whose Tickets are on it, read-only, through the TicketTracker port,
// the agents writing the issues through GitHub's MCP server with the same token; GitHub Actions,
// the CI provider of the pull requests' workflow runs, read-only, through the CiProvider port, a Fix
// the build session reading a red run's logs through the same server.
export const GITHUB_PLUGIN: ConnectorPlugin = {
  connectors: [GITHUB_CONNECTOR],
  integrations: [GITHUB_TICKETS],
  providers: [
    GitHubApiUtils,
    GitHubFailureUtils,
    GitHubAudienceUtils,
    GitHubFailureStrategy,
    GitHubClient,
    GitHubMapper,
    GitHubCursorUtils,
    GitHubQueryUtils,
    GitHubIssuesClient,
    GitHubIssuesMapper,
    GitHubIssueKeyUtils,
    GitHubIssueSearchUtils,
    GitHubMilestonesUtils,
    GitHubActionsClient,
    GitHubActionsMapper,
  ],
  codeHosts: [GitHubClient],
  ticketTrackers: [GitHubIssuesClient],
  ciProviders: [GitHubActionsClient],
  // GitHub Actions' logs are read through GitHub's MCP server, not over REST.
  ciLogReaders: [],
};
