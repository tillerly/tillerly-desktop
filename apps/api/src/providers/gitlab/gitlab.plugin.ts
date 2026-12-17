import type { ConnectorPlugin } from '../../connectors/connector-plugin.interface';
import { GitLabPipelinesClient } from './ci/gitlab-pipelines.client';
import { GitLabPipelinesMapper } from './ci/gitlab-pipelines.mapper';
import { GitLabClient } from './code-host/gitlab.client';
import { GitLabMapper } from './code-host/gitlab.mapper';
import { GitLabCursorUtils } from './code-host/utils/gitlab-cursor.utils';
import { GitLabReviewUtils } from './code-host/utils/gitlab-review.utils';
import { GITLAB_CONNECTOR } from './gitlab.constants';
import { GitLabApiUtils } from './utils/gitlab-api.utils';
import { GitLabFailureUtils } from './utils/gitlab-failure.utils';
import { GitLabFailureStrategy } from './gitlab-failure.strategy';
import { GitLabAudienceUtils } from './utils/gitlab-audience.utils';
import { GitLabReadsUtils } from './utils/gitlab-reads.utils';
import { GitLabIssuesClient } from './tracker/gitlab-issues.client';
import { GITLAB_TICKETS } from './tracker/gitlab-issues.constants';
import { GitLabIssuesMapper } from './tracker/gitlab-issues.mapper';
import { GitLabEpicsUtils } from './tracker/utils/gitlab-epics.utils';
import { GitLabIssueKeyUtils } from './tracker/utils/gitlab-issue-key.utils';
import { GitLabIssuePathsUtils } from './tracker/utils/gitlab-issue-paths.utils';
import { GitLabIterationsUtils } from './tracker/utils/gitlab-iterations.utils';
import { GitLabProjectPathUtils } from './tracker/utils/gitlab-project-path.utils';

// GitLab, one account and one fine-grained token (D162): gitlab.com, the projects' code
// host, read-only, through the CodeHost port; its issues, the ticket tracker of the projects
// whose Tickets are on it, read-only, through the TicketTracker port, the agents writing the issues
// through GitLab's MCP server with the same token; its pipelines, a CI provider, read-only through
// the CiProvider port, a Fix the build session reading a red one's logs through the MCP server.
export const GITLAB_PLUGIN: ConnectorPlugin = {
  connectors: [GITLAB_CONNECTOR],
  integrations: [GITLAB_TICKETS],
  providers: [
    GitLabApiUtils,
    GitLabFailureUtils,
    GitLabFailureStrategy,
    GitLabReadsUtils,
    GitLabAudienceUtils,
    GitLabClient,
    GitLabMapper,
    GitLabCursorUtils,
    GitLabReviewUtils,
    GitLabIssuesClient,
    GitLabIssuesMapper,
    GitLabIssueKeyUtils,
    GitLabIssuePathsUtils,
    GitLabEpicsUtils,
    GitLabIterationsUtils,
    GitLabProjectPathUtils,
    GitLabPipelinesClient,
    GitLabPipelinesMapper,
  ],
  codeHosts: [GitLabClient],
  ticketTrackers: [GitLabIssuesClient],
  ciProviders: [GitLabPipelinesClient],
  ciLogReaders: [],
};
