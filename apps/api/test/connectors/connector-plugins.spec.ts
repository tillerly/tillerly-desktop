import { describe, expect, test } from 'vitest';
import type { Provider } from '@nestjs/common';
import { CONNECTOR_PLUGINS } from '../../src/providers/providers';
import { ConnectorsModule } from '../../src/connectors/connectors.module';
import { CI_PROVIDERS } from '../../src/connectors/ci/ci.constants';
import { CODE_HOSTS } from '../../src/connectors/code-hosts/code-hosts.constants';
import {
  CONNECTOR_CATALOGUE,
  CONNECTOR_INTEGRATIONS,
} from '../../src/connectors/connectors.constants';
import { TICKET_TRACKERS } from '../../src/connectors/trackers/trackers.constants';
import { CONFLUENCE_GUIDE } from '../../src/providers/atlassian/mcp/atlassian.constants';
import { JIRA_GUIDE } from '../../src/providers/atlassian/tracker/jira.constants';
import { DATADOG_GUIDE } from '../../src/providers/datadog/mcp/datadog.constants';
import type {
  CatalogueConnector,
  ConnectorForUse,
  ConnectorDefaults,
} from '../../src/connectors/connectors.interface';
import type { Integration } from '../../src/connectors/integrations/integrations.interface';
import { BitbucketClient } from '../../src/providers/atlassian/code-host/bitbucket.client';
import { BuildkiteClient } from '../../src/providers/buildkite/ci/buildkite.client';
import { GitHubClient } from '../../src/providers/github/code-host/github.client';
import { GitHubIssuesClient } from '../../src/providers/github/tracker/github-issues.client';
import { GitHubActionsClient } from '../../src/providers/github/ci/github-actions.client';
import { GitLabClient } from '../../src/providers/gitlab/code-host/gitlab.client';
import { GitLabPipelinesClient } from '../../src/providers/gitlab/ci/gitlab-pipelines.client';
import { GitLabIssuesClient } from '../../src/providers/gitlab/tracker/gitlab-issues.client';
import { GITLAB_ISSUES_GUIDE } from '../../src/providers/gitlab/tracker/gitlab-issues.constants';
import { GITHUB_ISSUES_GUIDE } from '../../src/providers/github/tracker/github-issues.constants';
import { JiraClient } from '../../src/providers/atlassian/tracker/jira.client';
import { ConnectorCatalogueUtils } from '../../src/connectors/utils/connector-catalogue.utils';

// The catalogue every member is given at bootstrap (D30), as it was before the vendors became
// plug-ins: the same keys, with the same rows, in the order of the providers since D130 — Atlassian's
// three first, one plug-in, then GitHub's. A plug-in that changes a row changes it here too, on
// purpose.
const CATALOGUE_ROWS: ConnectorDefaults[] = [
  {
    key: 'atlassian',
    name: 'Atlassian',
    description:
      'The MCP server the agents reach Jira (the Tickets of a project on a Jira site) and Confluence (the Documentation of a project) through. Its credential is a personal API token with granular scopes, sent as Basic auth (email and token); your admin must enable API token authentication.',
    kind: 'mcp',
    // Born with a stored credential (D182): a session of Claude Code loads no server of claude mcp add.
    authMode: 'credential',
    authScheme: 'basic',
    url: 'https://mcp.atlassian.com/v2/mcp',
    harnessServerName: null,
    tracker: null,
    minimumTools: {
      count: 5,
      missing:
        'the API token misses the granular Jira scopes (read:jira-work and the write scopes), so the Jira tools are hidden',
    },
  },
  {
    key: 'bitbucket',
    name: 'Bitbucket',
    description:
      'The resolvers read their pull requests and the review comments, through this service, read-only. Create an API token with the read scopes for pull requests and repositories only, and for workspaces when a repository is public.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    url: 'https://api.bitbucket.org/2.0',
    harnessServerName: null,
    tracker: null,
    minimumTools: null,
  },
  {
    key: 'jira',
    name: 'Jira',
    description:
      'A site of Jira: the Tickets of the projects that choose it, read on its Site URL. The Builder reads their tickets through this service, read-only, and their agents use Atlassian. Until its Site URL is set, its projects are not read. Create an Atlassian API token (email and token, Basic auth). A project on another site chooses the Jira site added for it.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    url: null,
    harnessServerName: null,
    tracker: 'jira',
    minimumTools: null,
  },
  // GitHub's code host and Issues, its own plug-in after Atlassian's (D129): one token,
  // whose connector is a tracker's site too.
  {
    key: 'github',
    name: 'GitHub',
    description:
      "Repositories, pull requests, issues and workflow runs, for this service and the agents: this service reads the pull requests, their review comments, their workflow runs and the issues of the projects whose Tickets are on GitHub, read-only, and the agents write those issues and read a red run's logs through GitHub's MCP server. Create one fine-grained personal access token for the repositories of your projects: Contents, Metadata, Pull requests and Actions read-only, Issues read and write.",
    kind: 'api',
    authMode: 'credential',
    authScheme: 'bearer',
    url: 'https://api.github.com',
    harnessServerName: null,
    tracker: 'github',
    minimumTools: null,
  },
  // GitLab's code host and issues, its own plug-in after GitHub's (D162): one fine-grained
  // token, whose connector is a tracker's site too.
  {
    key: 'gitlab',
    name: 'GitLab',
    description:
      "Projects, pull requests, issues and pipelines, for this service and the agents: this service reads the pull requests of your projects, their review comments, their pipelines and the issues of the projects whose Tickets are on GitLab, read-only, and the agents write those issues and read a red pipeline's logs through GitLab's MCP server, with the same fine-grained personal access token, whose permissions the steps below name.",
    kind: 'api',
    authMode: 'credential',
    authScheme: 'bearer',
    url: 'https://gitlab.com/api/v4',
    harnessServerName: null,
    tracker: 'gitlab',
    minimumTools: null,
  },
  {
    key: 'datadog',
    name: 'Datadog',
    description:
      'The Logs of a project: its triage reads the errors of the service named after its repository. A stored credential is an API key and an application key; set the MCP endpoint of your Datadog site.',
    kind: 'mcp',
    authMode: 'harness',
    authScheme: 'key_pair',
    url: 'https://mcp.datadoghq.eu/api/unstable/mcp-server/mcp',
    harnessServerName: 'claude_ai_Datadog',
    tracker: null,
    minimumTools: null,
  },
  {
    key: 'slack',
    name: 'Slack',
    description:
      'It fills no role of a project: an agent reaches its tools only when a rule of your Policy allows them.',
    kind: 'mcp',
    authMode: 'harness',
    authScheme: 'bearer',
    url: 'https://mcp.slack.com/mcp',
    harnessServerName: 'claude_ai_Slack',
    tracker: null,
    minimumTools: null,
  },
  {
    key: 'buildkite',
    name: 'Buildkite',
    description:
      'The Builder reads the builds of your pull requests through this service, read-only, and a Fix the build session reads the logs of a red build through it. Create an API access token with the read_builds and read_build_logs scopes, and set the URL to https://api.buildkite.com/v2/organizations/<your organization slug>.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'bearer',
    url: null,
    harnessServerName: null,
    tracker: null,
    minimumTools: null,
  },
];

// The integrations, by role, as they were before: the tools of each role, its MCP connector, its
// guide.
const INTEGRATIONS_BY_ROLE = [
  {
    role: 'documentation',
    agentConnectorKey: 'atlassian',
    tools: {
      read: [
        'getAccessibleAtlassianResources',
        'atlassianUserInfo',
        'discover',
        'executeRead',
        'getContentFormatGuide',
        'search',
        'getConfluenceContent',
        'searchConfluence',
        'getConfluencePage',
        'getConfluencePageDescendants',
        'searchConfluenceUsingCql',
      ],
      write: [
        'createConfluenceContent',
        'updateConfluenceContent',
        'createConfluencePage',
        'updateConfluencePage',
        'executeWrite',
      ],
    },
    guide: CONFLUENCE_GUIDE,
  },
  {
    role: 'logs',
    agentConnectorKey: 'datadog',
    tools: {
      read: [
        'list_datadog_skills',
        'load_datadog_skill',
        'search_datadog_logs',
        'analyze_datadog_logs',
        'search_datadog_error_tracking_issues',
        'get_datadog_error_tracking_issue',
        'analyze_datadog_error_tracking_errors',
        'search_datadog_spans',
        'get_datadog_trace',
        'search_datadog_entities',
      ],
      write: [],
    },
    guide: DATADOG_GUIDE,
  },
  {
    role: 'tickets',
    agentConnectorKey: 'atlassian',
    tools: {
      read: [
        'getAccessibleAtlassianResources',
        'atlassianUserInfo',
        'discover',
        'executeRead',
        'getContentFormatGuide',
        'search',
        'searchJiraIssuesUsingJql',
        'getJiraIssue',
        'getJiraProjectIssueTypesMetadata',
        'getJiraIssueTypeMetaWithFields',
        'getIssueLinkTypes',
        'getTransitionsForJiraIssue',
      ],
      write: [
        'createJiraIssue',
        'editJiraIssue',
        'transitionJiraIssue',
        'addCommentToJiraIssue',
        'addOrEditJiraIssueComment',
        'createIssueLink',
      ],
    },
    guide: JIRA_GUIDE,
  },
  // GitHub Issues, through GitHub's MCP server with the GitHub connector's own token.
  {
    role: 'tickets',
    agentConnectorKey: 'github',
    tools: {
      read: [
        'get_me',
        'issue_read',
        'list_issues',
        'search_issues',
        'list_issue_types',
        'list_issue_fields',
        'get_label',
      ],
      write: ['issue_write', 'add_issue_comment', 'update_issue_comment', 'sub_issue_write'],
    },
    guide: GITHUB_ISSUES_GUIDE,
  },
  // GitLab's issues, through GitLab's MCP server with the GitLab connector's own token.
  {
    role: 'tickets',
    agentConnectorKey: 'gitlab',
    tools: {
      read: [
        'get_user',
        'get_work_item',
        'list_work_items',
        'get_work_item_types',
        'search_labels',
        'list_milestones',
      ],
      write: ['save_work_item', 'save_note', 'link_work_items'],
    },
    guide: GITLAB_ISSUES_GUIDE,
  },
];

// What the module the AppModule builds provides under a token.
const module = ConnectorsModule.forPlugins(CONNECTOR_PLUGINS);
const providerOf = (token: symbol): Provider & { useValue?: unknown; inject?: unknown[] } => {
  const found = (module.providers ?? []).find(
    (provider) =>
      typeof provider === 'object' && 'provide' in provider && provider.provide === token,
  );
  if (!found || typeof found !== 'object') {
    throw new Error(`Nothing is provided under ${String(token)}`);
  }
  return found as Provider & { useValue?: unknown; inject?: unknown[] };
};

describe('ConnectorsModule.forPlugins: the catalogue and the ports built from the plug-ins', () => {
  test('Given the plug-ins of the AppModule, when the catalogue is built, then it ensures exactly the keys and the rows it ensured before', () => {
    const catalogue = providerOf(CONNECTOR_CATALOGUE).useValue as CatalogueConnector[];

    expect(catalogue.map(({ defaults }) => defaults)).toEqual(CATALOGUE_ROWS);
    // Only GitHub's and GitLab's APIs name their vendor's MCP server, which the agents reach with
    // their token.
    expect(
      catalogue.flatMap(({ defaults, agentMcp }) => (agentMcp ? [[defaults.key, agentMcp]] : [])),
    ).toEqual([
      [
        'github',
        {
          base: 'none',
          url: 'https://api.githubcopilot.com/mcp/',
          headers: { 'X-MCP-Toolsets': 'issues,context,actions' },
        },
      ],
      [
        'gitlab',
        {
          base: 'connector_url',
          url: '/mcp',
          headers: { 'X-Gitlab-Enabled-Mcp-Server-Toolsets': 'core,work_items,ci' },
        },
      ],
    ]);
  });

  test("Given the plug-ins, when the agents' MCP servers are read for the built-in cards on their URLs, then GitLab's is under its card's URL, its slashes dropped, GitHub's at its own address, and only GitLab's is the connection test's (D166)", () => {
    const utils = new ConnectorCatalogueUtils(
      providerOf(CONNECTOR_CATALOGUE).useValue as CatalogueConnector[],
    );
    const card = (key: string, url: string | null) => ({ key, url }) as unknown as ConnectorForUse;

    expect(utils.agentMcpOf(card('gitlab', 'https://gitlab.com/api/v4/'))?.url).toBe(
      'https://gitlab.com/api/v4/mcp',
    );
    expect(utils.agentMcpOf(card('gitlab', null))).toBeNull();
    expect(utils.agentMcpOf(card('github', 'https://api.github.com'))?.url).toBe(
      'https://api.githubcopilot.com/mcp/',
    );
    expect(utils.agentMcpOf(card('jira', 'https://acme.atlassian.net'))).toBeNull();
    expect(utils.testedAgentMcpOf(card('gitlab', 'https://gitlab.com/api/v4'))?.url).toBe(
      'https://gitlab.com/api/v4/mcp',
    );
    expect(utils.testedAgentMcpOf(card('github', 'https://api.github.com'))).toBeNull();
  });

  test("Given the plug-ins, when the dashboard groups the connectors, then each built-in one is in its plug-in's group, a tracker site a human added in Tickets and any other in Other", () => {
    const catalogue = providerOf(CONNECTOR_CATALOGUE).useValue as CatalogueConnector[];
    const utils = new ConnectorCatalogueUtils(catalogue);

    expect(catalogue.map(({ defaults, group }) => [defaults.key, group])).toEqual([
      ['atlassian', 'documentation'],
      ['bitbucket', 'code_host'],
      ['jira', 'tickets'],
      ['github', 'code_host'],
      ['gitlab', 'code_host'],
      ['datadog', 'logs'],
      ['slack', 'other'],
      ['buildkite', 'ci'],
    ]);
    expect(utils.groupOf('jira', 'jira')).toBe('tickets');
    expect(utils.groupOf('jira-lending', 'jira')).toBe('tickets');
    expect(utils.groupOf('notes', null)).toBe('other');
  });

  test('Given the plug-ins, when the integrations are built, then each role keeps its tools, its MCP connector and its guide', () => {
    const integrations = providerOf(CONNECTOR_INTEGRATIONS).useValue as Integration[];

    expect(
      integrations
        .map((integration) => ({
          role: integration.role,
          agentConnectorKey: integration.agentConnectorKey,
          tools: integration.tools,
          guide: integration.guide,
        }))
        .sort((a, b) => a.role.localeCompare(b.role)),
    ).toEqual(INTEGRATIONS_BY_ROLE);
    expect(
      CATALOGUE_ROWS.map((row) => [
        row.key,
        integrations.filter((integration) => integration.fills(row)).map(({ role }) => role),
      ]),
    ).toEqual([
      ['atlassian', ['documentation']],
      ['bitbucket', []],
      ['jira', ['tickets']],
      ['github', ['tickets']],
      ['gitlab', ['tickets']],
      ['datadog', ['logs']],
      ['slack', []],
      ['buildkite', []],
    ]);
  });

  test('Given the plug-ins, when the ports are built, then each registry holds its vendor adapter, and every adapter is a provider of its plug-in', () => {
    expect(providerOf(CODE_HOSTS).inject).toEqual([BitbucketClient, GitHubClient, GitLabClient]);
    expect(providerOf(TICKET_TRACKERS).inject).toEqual([
      JiraClient,
      GitHubIssuesClient,
      GitLabIssuesClient,
    ]);
    expect(providerOf(CI_PROVIDERS).inject).toEqual([
      GitHubActionsClient,
      GitLabPipelinesClient,
      BuildkiteClient,
    ]);
    for (const plugin of CONNECTOR_PLUGINS) {
      for (const adapter of [plugin.codeHosts, plugin.ticketTrackers, plugin.ciProviders].flat()) {
        expect(plugin.providers).toContain(adapter);
      }
    }
  });

  test('Given the module, when it is imported once by the AppModule, then it is global: the modules that read a port import nothing', () => {
    expect(module.global).toBe(true);
  });
});
