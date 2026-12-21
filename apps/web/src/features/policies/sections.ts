import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { ALL_TOOLS } from '@tillerly/contracts/policies/policies.constants';
import type {
  PolicyRuleKind,
  PolicyRuleView,
  PolicyView,
} from '@tillerly/contracts/policies/policies.types';
import { list } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';

// The sections of an agent's tab (D155): its tools by server (`servers.ts`), then, for an agent
// that runs commands, a section of lines per kind — its commands, its network, its command secrets.
export type PolicySectionKind = PolicyRuleKind | 'secret';

export type LineSectionKind = Exclude<PolicySectionKind, 'tool'>;

export const LINE_SECTIONS: readonly LineSectionKind[] = ['command', 'destination', 'secret'];

// The sections of lines an agent's tab shows: all of them for an agent that runs commands, none
// else.
export const lineSectionsOf = (runsCommands: boolean): readonly LineSectionKind[] =>
  runsCommands ? LINE_SECTIONS : [];

// What removes a line: a rule, or a command secret.
export type PolicyLineSource = 'rule' | 'secret';

// A line of a section: its target as the page writes it, its agents, what it is, and the refusal it
// meets now when a fixed limit came after it — never sent to a session then (D224, D225, D226).
export interface PolicyLine {
  id: string;
  target: string;
  agents: readonly ActorType[];
  source: PolicyLineSource;
  noLongerAllowed: string | null;
}

// The refusal a stored line meets now, by its id; null: it still holds.
const noLongerAllowedOf = (view: PolicyView, id: string): string | null =>
  view.noLongerAllowed.find((line) => line.id === id)?.message ?? null;

// Whether a kind is for every agent: a tool is; a command, a destination or a command secret is for
// an agent that runs commands (the API refuses it otherwise, AGENT_RUNS_NO_COMMAND).
export const FOR_EVERY_AGENT: Record<PolicySectionKind, boolean> = {
  command: false,
  tool: true,
  destination: false,
  secret: false,
};

// A rule's target, by its kind.
export const targetOf = (rule: PolicyRuleView): string => {
  switch (rule.kind) {
    case 'command':
      return rule.command;
    case 'tool':
      return i18n.t('policies:targets.tool', {
        connector: rule.connector.name,
        tool: rule.tool === ALL_TOOLS ? i18n.t('policies:targets.allTools') : rule.tool,
      });
    case 'destination':
      return i18n.t('policies:targets.destination', { host: rule.host, port: rule.port });
    default: {
      const unknownKind: never = rule;
      return unknownKind;
    }
  }
};

const ruleLinesOf = (view: PolicyView, kind: PolicyRuleKind): PolicyLine[] =>
  view.rules
    .filter((rule) => rule.kind === kind)
    .map((rule) => ({
      id: rule.id,
      target: targetOf(rule),
      agents: rule.agents,
      source: 'rule',
      noLongerAllowed: noLongerAllowedOf(view, rule.id),
    }));

const LINES: Record<PolicySectionKind, (view: PolicyView) => PolicyLine[]> = {
  command: (view) => ruleLinesOf(view, 'command'),
  tool: (view) => ruleLinesOf(view, 'tool'),
  destination: (view) => ruleLinesOf(view, 'destination'),
  secret: (view) =>
    view.commandSecrets.map((secret) => ({
      id: secret.id,
      target: i18n.t('policies:targets.secret', {
        variable: secret.variable,
        command: secret.command,
      }),
      agents: secret.agents,
      source: 'secret',
      noLongerAllowed: noLongerAllowedOf(view, secret.id),
    })),
};

export const linesOf = (view: PolicyView, kind: PolicySectionKind): PolicyLine[] =>
  LINES[kind](view);

// A section's lines for one agent: those that name it.
export const linesFor = (
  view: PolicyView,
  kind: PolicySectionKind,
  agent: ActorType,
): PolicyLine[] => linesOf(view, kind).filter((line) => line.agents.includes(agent));

// The other agents a line is also for, in a few words; null when it is the tab's agent's alone.
export const alsoAgentsOf = (line: PolicyLine, agent: ActorType): string | null => {
  const others = line.agents.filter((other) => other !== agent);
  return others.length === 0
    ? null
    : i18n.t('policies:servers.alsoFor', { agents: list(others.map(agentLabelOf)) });
};

// The agents chosen once one is checked or unchecked.
export const toggledAgents = (chosen: readonly ActorType[], agent: ActorType): ActorType[] =>
  chosen.includes(agent) ? chosen.filter((other) => other !== agent) : chosen.concat(agent);

// An agent's name, as the glossary says it.
export const agentLabelOf = (agent: ActorType): string => i18n.t(`policies:agents.${agent}`);

export const agentsLabelOf = (agents: readonly ActorType[]): string =>
  list(agents.map(agentLabelOf));

// The programs no rule lets out of the sandbox (D153), a line per kind: its name, then its
// programs.
export interface RefusedProgramsLine {
  kind: string;
  label: string;
  programs: string;
}

export const refusedProgramsOf = (view: PolicyView): RefusedProgramsLine[] =>
  view.neverOutsideTheSandbox.map(({ kind, programs }) => ({
    kind,
    label: i18n.t(`policies:always.kinds.${kind}`),
    programs: list(programs),
  }));
