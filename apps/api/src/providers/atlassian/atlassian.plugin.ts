import { BitbucketFailureStrategy } from './code-host/bitbucket-failure.strategy';
import { JiraFailureStrategy } from './tracker/jira-failure.strategy';
import type { ConnectorPlugin } from '../../connectors/connector-plugin.interface';
import { BitbucketClient } from './code-host/bitbucket.client';
import { BITBUCKET_CONNECTOR } from './code-host/bitbucket.constants';
import { BitbucketMapper } from './code-host/bitbucket.mapper';
import { BitbucketCursorUtils } from './code-host/utils/bitbucket-cursor.utils';
import { BitbucketQueryUtils } from './code-host/utils/bitbucket-query.utils';
import { BitbucketRefusalUtils } from './code-host/utils/bitbucket-refusal.utils';
import { ATLASSIAN_CONNECTOR, CONFLUENCE_DOCUMENTATION } from './mcp/atlassian.constants';
import { JiraClient } from './tracker/jira.client';
import { JIRA_CONNECTOR, JIRA_TICKETS } from './tracker/jira.constants';
import { JiraMapper } from './tracker/jira.mapper';
import { AdfUtils } from './tracker/utils/adf.utils';
import { JiraFieldsUtils } from './tracker/utils/jira-fields.utils';
import { JiraJqlUtils } from './tracker/utils/jira-jql.utils';
import { JiraSprintsUtils } from './tracker/utils/jira-sprints.utils';

// Atlassian, one account and one kind of token for its products (D130): its MCP server, the agents'
// way to Jira and Confluence, which the service calls only for a connection test; Bitbucket Cloud, the
// projects' code host, read-only, through the CodeHost port; Jira Cloud, the ticket tracker of the
// projects whose Tickets are on one of its sites, read-only, through the TicketTracker port.
export const ATLASSIAN_PLUGIN: ConnectorPlugin = {
  connectors: [ATLASSIAN_CONNECTOR, BITBUCKET_CONNECTOR, JIRA_CONNECTOR],
  integrations: [CONFLUENCE_DOCUMENTATION, JIRA_TICKETS],
  providers: [
    BitbucketClient,
    BitbucketMapper,
    BitbucketRefusalUtils,
    BitbucketQueryUtils,
    BitbucketCursorUtils,
    BitbucketFailureStrategy,
    JiraClient,
    JiraMapper,
    AdfUtils,
    JiraFieldsUtils,
    JiraJqlUtils,
    JiraSprintsUtils,
    JiraFailureStrategy,
  ],
  codeHosts: [BitbucketClient],
  ticketTrackers: [JiraClient],
  ciProviders: [],
  ciLogReaders: [],
};
