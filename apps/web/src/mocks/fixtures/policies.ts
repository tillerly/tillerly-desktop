import type { ToolAccess } from '@tillerly/contracts/connectors/integrations/integrations.types';
import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PolicyRefusalView,
  PolicyRuleView,
  AgentGrantsView,
  CodeServerView,
  CommandSecretView,
  ConnectorToolsView,
  PolicyConnectorView,
  PolicyRefusalsView,
  PolicyView,
  NoLongerAllowedView,
} from '@tillerly/contracts/policies/policies.types';

// The workflow server and the Runner's, as the API names them.
const workflow = (tools: string[]): CodeServerView => ({
  origin: 'workflow',
  server: 'workflow',
  connector: null,
  tools,
  roles: [],
});

const runner = (tools: string[]): CodeServerView => ({
  origin: 'runner',
  server: 'runner',
  connector: null,
  tools,
  roles: [],
});

// The member's Jira, the tickets' server: its tools by the agent's access.
const atlassian = (tools: string[], access: ToolAccess): CodeServerView => ({
  origin: 'connector',
  server: 'atlassian',
  connector: { id: 'connector-atlassian', key: 'atlassian', name: 'Atlassian' },
  tools,
  roles: [
    {
      role: 'tickets',
      access,
      fillers: [{ id: 'connector-jira', key: 'jira-acme', name: 'Jira acme' }],
    },
  ],
});

// Policies as the API answers them (D153, D155), typed by the contract: what the code gives each
// agent, a member's Policy and its rules — commands, tools, command secrets —, what their sessions
// were refused, and a connector's tools.
//
// What the code gives each agent, as the API answers it: only the Resolver runs commands.
export const CODE_AGENTS: AgentGrantsView[] = [
  {
    agent: 'triage',
    runsCommands: false,
    servers: [workflow(['report_error']), atlassian(['getJiraIssue', 'createJiraIssue'], 'write')],
    roles: [{ role: 'tickets', access: 'write' }],
  },
  {
    agent: 'resolver',
    runsCommands: true,
    servers: [
      workflow(['claim_ticket', 'report_progress', 'record_pr', 'ask_human']),
      runner(['open_worktree', 'push_branch']),
      atlassian(['getJiraIssue', 'createJiraIssue'], 'write'),
    ],
    roles: [{ role: 'tickets', access: 'write' }],
  },
  {
    agent: 'planner',
    runsCommands: false,
    servers: [workflow(['get_plan']), atlassian(['getJiraIssue'], 'read')],
    roles: [{ role: 'tickets', access: 'read' }],
  },
  {
    agent: 'publisher',
    runsCommands: false,
    servers: [workflow(['record_published'])],
    roles: [{ role: 'documentation', access: 'write' }],
  },
];

// A member's Policy with these rules and command secrets.
export const policyView = (
  rules: PolicyRuleView[] = [],
  commandSecrets: CommandSecretView[] = [],
  noLongerAllowed: NoLongerAllowedView[] = [],
): PolicyView => ({
  rules,
  commandSecrets,
  neverOutsideTheSandbox: [
    { kind: 'git_and_shells', programs: ['git', 'bash'] },
    { kind: 'packages', programs: ['npm'] },
  ],
  agents: CODE_AGENTS,
  noLongerAllowed,
});

export const commandRule = (id: string, command: string): PolicyRuleView => ({
  id,
  kind: 'command',
  command,
  agents: ['resolver'],
  createdAt: '2026-11-19T10:00:00.000Z',
});

// A tool's rule on a connector: one tool, or every tool of a custom MCP server (`*`).
export const toolRule = (
  id: string,
  connector: PolicyConnectorView,
  tool: string,
  agents: ActorType[] = ['planner'],
): PolicyRuleView => ({
  id,
  kind: 'tool',
  connector: { id: connector.id, key: connector.key, name: connector.name },
  tool,
  agents,
  createdAt: '2026-11-19T10:00:00.000Z',
});

export const commandSecret = (
  id: string,
  variable: string,
  command: string,
): CommandSecretView => ({
  id,
  variable,
  command,
  agents: ['resolver'],
  createdAt: '2026-11-19T10:00:00.000Z',
});

// What an agent's sessions were refused, as the API answers it.
export const refusalsView = (refusals: PolicyRefusalView[] = []): PolicyRefusalsView => ({
  agent: 'resolver',
  since: '2026-11-06T10:00:00.000Z',
  refusals,
});

export const refusedTool = (connector: PolicyConnectorView, tool: string): PolicyRefusalView => ({
  kind: 'tool',
  connector: { id: connector.id, key: connector.key, name: connector.name },
  tool,
  runs: 2,
  lastAt: '2026-11-19T09:00:00.000Z',
  lastRunId: 'run-9',
});

export const refusedHost = (host: string, port: number): PolicyRefusalView => ({
  kind: 'destination',
  host,
  port,
  runs: 1,
  lastAt: '2026-11-18T09:00:00.000Z',
  lastRunId: 'run-8',
});

// A connector's tools, read from its server.
export const connectorToolsView = (
  connector: PolicyConnectorView,
  tools: string[],
): ConnectorToolsView => ({
  connector: { id: connector.id, key: connector.key, name: connector.name },
  tools,
  source: 'server',
  miss: null,
  message: null,
  allToolsAllowed: true,
});
