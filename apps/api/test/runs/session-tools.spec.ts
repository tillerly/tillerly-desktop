import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { describe, expect, test } from 'vitest';
import { DATADOG_GUIDE } from '../../src/providers/datadog/mcp/datadog.constants';
import { JIRA_GUIDE } from '../../src/providers/atlassian/tracker/jira.constants';
import type { ActorType } from '../../src/actors/actors.types';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import type { ProjectConnection } from '../../src/projects/projects.interface';
import { SessionToolsUtils } from '../../src/runs/planning/utils/session-tools.utils';

// `SessionToolsUtils` over `IntegrationsUtils`: the connectors and tools each actor gets from its
// projects' connectors by role — the triage reads the logs and writes tickets, the planner only
// reads, the publisher writes, a resolver writes tickets, reads the documentation and needs each
// code host once —, a project with no connector or a custom server in a role giving nothing, two
// Jira sites one MCP server; and the guides a session's prompt reads, each once, only those of the
// roles it reaches.

const sessionTools = new SessionToolsUtils(new IntegrationsUtils(INTEGRATIONS));

const connection = (
  role: ProjectConnection['role'],
  connectorKey: string,
  tracker: ProjectConnection['tracker'] = null,
): ProjectConnection => ({
  role,
  connectorId: `connector-${connectorKey}`,
  connectorKey,
  connectorName: connectorKey,
  tracker,
  builtIn: true,
  url: null,
});

// A project on a Jira site, documented on Confluence, with its logs on Datadog.
const PROJECT = [
  connection('tickets', 'jira-acme', 'jira'),
  connection('documentation', 'atlassian'),
  connection('logs', 'datadog'),
];

// The connectors a session needs, and its grants written server:tool, to read them at a glance.
const toolsOf = (
  actorType: ActorType,
  connections = PROJECT,
  codeHostKeys: readonly string[] = ['bitbucket'],
) => {
  const { connectorKeys, grants } = sessionTools.of({ actorType, connections, codeHostKeys });
  return {
    connectorKeys,
    allow: grants.flatMap(({ server, tools }) => (tools ?? []).map((tool) => `${server}:${tool}`)),
  };
};

describe("SessionToolsUtils: what a session reaches of its projects' connectors", () => {
  test('Given a triage on a project with its three roles, when its tools are built, then it reads the logs and writes tickets, and never touches the documentation', () => {
    const { connectorKeys, allow } = toolsOf('triage');

    expect(connectorKeys).toEqual(['atlassian', 'datadog']);
    expect(allow).toEqual(
      expect.arrayContaining([
        'datadog:search_datadog_logs',
        'atlassian:searchJiraIssuesUsingJql',
        'atlassian:createJiraIssue',
      ]),
    );
    expect(allow).not.toContain('atlassian:getConfluencePage');
    expect(allow).not.toContain('atlassian:executeWrite');
  });

  test('Given the planner, when its tools are built, then it only reads: the documentation and the tickets, nothing that writes', () => {
    const { allow } = toolsOf('planner');

    expect(allow).toEqual(
      expect.arrayContaining(['atlassian:getConfluencePage', 'atlassian:getJiraIssue']),
    );
    for (const write of [
      'createJiraIssue',
      'editJiraIssue',
      'createConfluencePage',
      'executeWrite',
      'createIssueLink',
    ]) {
      expect(allow).not.toContain(`atlassian:${write}`);
    }
    expect(allow.some((rule) => rule.startsWith('datadog:'))).toBe(false);
  });

  test('Given the publisher, when its tools are built, then it writes the documentation and the tickets', () => {
    expect(toolsOf('publisher').allow).toEqual(
      expect.arrayContaining([
        'atlassian:createConfluencePage',
        'atlassian:executeWrite',
        'atlassian:createJiraIssue',
      ]),
    );
  });

  test('Given a resolver, when its tools are built, then it writes tickets, reads the documentation, and needs the code host', () => {
    const { connectorKeys, allow } = toolsOf('resolver');

    expect(connectorKeys).toEqual(['atlassian', 'bitbucket']);
    expect(allow).toContain('atlassian:transitionJiraIssue');
    expect(allow).toContain('atlassian:getConfluencePage');
    expect(allow).not.toContain('atlassian:createConfluencePage');
  });

  test('Given a resolver on projects of two code hosts, when its tools are built, then it needs the connector of each, once; a triage needs none of them', () => {
    expect(toolsOf('resolver', [], ['bitbucket', 'other-host', 'bitbucket']).connectorKeys).toEqual(
      ['bitbucket', 'other-host'],
    );
    expect(toolsOf('triage', [], ['bitbucket', 'other-host']).connectorKeys).toEqual([]);
  });

  test('Given a project with no connector, or a custom MCP server in a role, when the tools are built, then the session reaches none of them', () => {
    expect(toolsOf('triage', [])).toEqual({ connectorKeys: [], allow: [] });
    expect(toolsOf('triage', [connection('logs', 'sentry')])).toEqual({
      connectorKeys: [],
      allow: [],
    });
  });

  test('Given two repositories of a plan on two Jira sites, when the planner tools are built, then they are one MCP server, granted each tool once', () => {
    const { connectorKeys, allow } = toolsOf('planner', [
      connection('tickets', 'jira', 'jira'),
      connection('tickets', 'jira-acme', 'jira'),
    ]);

    expect(connectorKeys).toEqual(['atlassian']);
    expect(allow.filter((rule) => rule === 'atlassian:getJiraIssue')).toHaveLength(1);
  });
});

describe('SessionToolsUtils: the guides a session’s prompt reads', () => {
  test('Given a triage on a project with its three roles, when its guides are read, then it gets the logs’ and the ticket tracker’s, not the documentation’s it is not given', () => {
    expect(sessionTools.guidesOf({ actorType: 'triage', connections: PROJECT })).toEqual({
      tickets: [JIRA_GUIDE],
      documentation: [],
      logs: [DATADOG_GUIDE],
    });
  });

  test('Given two repositories on two Jira sites, when the planner’s guides are read, then the Jira guide is read once', () => {
    expect(
      sessionTools.guidesOf({
        actorType: 'planner',
        connections: [
          connection('tickets', 'jira', 'jira'),
          connection('tickets', 'jira-acme', 'jira'),
          connection('logs', 'sentry'),
        ],
      }),
    ).toEqual({ tickets: [JIRA_GUIDE], documentation: [], logs: [] });
  });
});
