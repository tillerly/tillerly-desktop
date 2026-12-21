import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { ALL_TOOLS } from '@tillerly/contracts/policies/policies.constants';
import type {
  CodeServerView,
  PolicyView,
  ToolRuleView,
} from '@tillerly/contracts/policies/policies.types';
import { unitList } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import { grantsOf } from './agent-tabs';
import type { PolicyLine } from './sections';

// The tools of an agent by MCP server (D155): the code's, locked, and the member's own, which a
// rule gives and its removal takes back.
//
// A tool of a server: the code's (`mine` null) or a rule of the member's.
export interface ToolLine {
  name: string;
  mine: PolicyLine | null;
}

// A server and the agent's tools on it.
export interface ServerLine {
  key: string;
  name: string;
  // Whether the code gives tools on it; else only the member's rules do.
  code: boolean;
  tools: ToolLine[];
}

// How many tool names a server's row shows before "and N more".
export const SERVER_SUMMARY_TOOLS = 3;

const serverNameOf = (server: CodeServerView): string =>
  server.connector?.name ?? i18n.t(`policies:servers.${server.origin}`, { key: server.server });

const toolNameOf = (rule: ToolRuleView): string =>
  rule.tool === ALL_TOOLS ? i18n.t('policies:targets.allTools') : rule.tool;

const mineOf = (rule: ToolRuleView): ToolLine => ({
  name: toolNameOf(rule),
  mine: {
    id: rule.id,
    target: i18n.t('policies:targets.tool', {
      connector: rule.connector.name,
      tool: toolNameOf(rule),
    }),
    agents: rule.agents,
    source: 'rule',
    // A tool's rule is its connector's, checked when it was written: no fixed limit comes after it.
    noLongerAllowed: null,
  },
});

// The agent's tool rules, those of one server first-come.
const toolRulesOf = (view: PolicyView, agent: ActorType): ToolRuleView[] =>
  view.rules.flatMap((rule) => (rule.kind === 'tool' && rule.agents.includes(agent) ? [rule] : []));

// The servers the code gives the agent tools on, each with the member's rules on it after the code's;
// then the servers only the member's rules name.
export const serversOf = (view: PolicyView, agent: ActorType): ServerLine[] => {
  const rules = toolRulesOf(view, agent);
  const coded = grantsOf(view, agent).servers.map((server): ServerLine => ({
    key: server.server,
    name: serverNameOf(server),
    code: true,
    tools: server.tools
      .map((name): ToolLine => ({ name, mine: null }))
      .concat(rules.filter((rule) => rule.connector.key === server.server).map(mineOf)),
  }));
  const codedKeys = coded.map(({ key }) => key);
  const onlyMine = Array.from(
    new Set(rules.map((rule) => rule.connector.key).filter((key) => !codedKeys.includes(key))),
  ).map((key): ServerLine => {
    const own = rules.filter((rule) => rule.connector.key === key);
    return { key, name: own[0].connector.name, code: false, tools: own.map(mineOf) };
  });
  return coded.concat(onlyMine);
};

// A server's row, in a few words: its first tools, and how many more.
export const serverSummaryOf = ({ tools }: ServerLine): string => {
  const names = unitList(tools.slice(0, SERVER_SUMMARY_TOOLS).map(({ name }) => name));
  const more = tools.length - SERVER_SUMMARY_TOOLS;
  return more > 0 ? i18n.t('policies:servers.more', { tools: names, count: more }) : names;
};

// The tools of a connector the agent already has, as their rules name them (`*` every one): the code's
// and the member's — what its picker shows checked and locked.
export const heldToolsOf = (view: PolicyView, agent: ActorType, connectorKey: string): string[] =>
  (grantsOf(view, agent).servers.find(({ server }) => server === connectorKey)?.tools ?? []).concat(
    toolRulesOf(view, agent)
      .filter((rule) => rule.connector.key === connectorKey)
      .map((rule) => rule.tool),
  );

// The connectors a tool's rule may name for an agent: those that are an MCP server — a custom one, or
// one whose server the code already gives the agent tools on —, never a site whose tools are another
// server's (a Jira site's are Atlassian's).
export const pickableConnectorsOf = (
  view: PolicyView,
  agent: ActorType,
  connectors: readonly ConnectorView[],
): ConnectorView[] => {
  const servers = grantsOf(view, agent).servers.map(({ server }) => server);
  return connectors.filter(
    (connector) => connector.kind === 'mcp' || servers.includes(connector.key),
  );
};
