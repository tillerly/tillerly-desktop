import { describe, expect, test } from 'vitest';
import { RUNNER_TOOLS } from '@tillerly/runner/protocol/runs/runs.constants';
import { ACTOR_ORDER, WORKFLOW_TOOLS } from '../../src/actors/actor-definitions.constants';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { CodeGrantsUtils } from '../../src/policies/utils/code-grants.utils';
import { PolicyLimitsUtils } from '../../src/policies/utils/policy-limits.utils';
import { DestinationLimitsUtils } from '../../src/policies/utils/destination-limits.utils';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { connectorViewOf } from './policy-fixtures';
import type { CodeServerView } from '../../src/policies/policies.types';

// What the code gives each agent before any rule (D155), by MCP server: the workflow's, the
// Runner's, and one per server the integrations of the member's connectors name.

const grants = new CodeGrantsUtils(
  new IntegrationsUtils(INTEGRATIONS),
  new OptionalUtils(),
  new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils()),
);

const ATLASSIAN = connectorViewOf({ id: 'c-atlassian', key: 'atlassian', name: 'Atlassian' });
const JIRA_ACME = connectorViewOf({
  id: 'c-jira-acme',
  key: 'jira-acme',
  name: 'Jira of acme',
  kind: 'api',
  tracker: 'jira',
});
const JIRA_GLOBEX = connectorViewOf({
  id: 'c-jira-globex',
  key: 'jira-globex',
  name: 'Jira of globex',
  kind: 'api',
  tracker: 'jira',
});
const CUSTOM = connectorViewOf({ id: 'c-acme-tools', key: 'acme-tools' });

const serverOf = (servers: CodeServerView[], server: string): CodeServerView | undefined =>
  servers.find((each) => each.server === server);

describe('CodeGrantsUtils: what the code gives an agent, by MCP server (D155)', () => {
  test.each(ACTOR_ORDER)(
    "Given the agent %s and no connector, when its grants are read, then the workflow server comes first with its workflow tools, in the code's order",
    (agent) => {
      const view = grants.agentOf(agent, []);

      expect(view.servers[0]).toStrictEqual({
        origin: 'workflow',
        server: 'workflow',
        connector: null,
        tools: Array.from(WORKFLOW_TOOLS[agent]),
        roles: [],
      });
    },
  );

  test("Given every agent, when their grants are read, then each has the Runner's server: the Resolver every tool of it, the others ask_permission alone (D154)", () => {
    const runners = ACTOR_ORDER.map((agent) => ({
      agent,
      tools: serverOf(grants.agentOf(agent, []).servers, 'runner')?.tools,
    }));

    expect(runners).toStrictEqual(
      ACTOR_ORDER.map((agent) => ({
        agent,
        tools: agent === 'resolver' ? Object.values(RUNNER_TOOLS) : [RUNNER_TOOLS.ask],
      })),
    );
    expect(serverOf(grants.agentOf('planner', []).servers, 'runner')).toStrictEqual({
      origin: 'runner',
      server: 'runner',
      connector: null,
      tools: [RUNNER_TOOLS.ask],
      roles: [],
    });
  });

  test("Given two sites of Jira and Atlassian, when the Planner's grants are read, then they are one Atlassian server: its tools each once, the member's Atlassian connector, the tickets filled by both sites and the documentation by Atlassian", () => {
    const view = grants.agentOf('planner', [JIRA_ACME, ATLASSIAN, JIRA_GLOBEX, CUSTOM]);
    const atlassian = serverOf(view.servers, 'atlassian');

    expect(view.servers.map(({ server }) => server)).toEqual(['workflow', 'runner', 'atlassian']);
    expect(atlassian?.origin).toBe('connector');
    expect(atlassian?.connector).toStrictEqual({
      id: 'c-atlassian',
      key: 'atlassian',
      name: 'Atlassian',
    });
    expect(atlassian?.roles).toStrictEqual([
      {
        role: 'tickets',
        access: 'read',
        fillers: [
          { id: 'c-jira-acme', key: 'jira-acme', name: 'Jira of acme' },
          { id: 'c-jira-globex', key: 'jira-globex', name: 'Jira of globex' },
        ],
      },
      {
        role: 'documentation',
        access: 'read',
        fillers: [{ id: 'c-atlassian', key: 'atlassian', name: 'Atlassian' }],
      },
    ]);
    expect(atlassian?.tools).toContain('searchJiraIssuesUsingJql');
    expect(atlassian?.tools).toContain('getConfluencePage');
    expect(new Set(atlassian?.tools).size).toBe(atlassian?.tools.length);
  });

  test("Given a site of Jira, when the Resolver, who writes tickets, and the Planner, who reads them, are read, then only the Resolver gets the tools that write; with no Atlassian connector of the member's, its server names none", () => {
    const resolver = serverOf(grants.agentOf('resolver', [JIRA_ACME]).servers, 'atlassian');
    const planner = serverOf(grants.agentOf('planner', [JIRA_ACME]).servers, 'atlassian');

    expect(resolver?.roles).toStrictEqual([
      {
        role: 'tickets',
        access: 'write',
        fillers: [{ id: 'c-jira-acme', key: 'jira-acme', name: 'Jira of acme' }],
      },
    ]);
    expect(resolver?.tools).toContain('createJiraIssue');
    expect(planner?.tools).toContain('getJiraIssue');
    expect(planner?.tools).not.toContain('createJiraIssue');
    expect(planner?.connector).toBeNull();
  });

  test('Given the Triage and no Datadog connector, when its grants are read, then no server serves its logs, and its roles still say it reads them', () => {
    const view = grants.agentOf('triage', [JIRA_ACME, CUSTOM]);

    expect(view.servers.map(({ server }) => server)).toEqual(['workflow', 'runner', 'atlassian']);
    expect(view.roles).toStrictEqual([
      { role: 'tickets', access: 'write' },
      { role: 'logs', access: 'read' },
    ]);
    expect(view.runsCommands).toBe(false);
  });
});
