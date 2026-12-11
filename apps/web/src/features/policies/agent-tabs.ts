import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { AgentGrantsView, PolicyView } from '@tillerly/contracts/policies/policies.types';

// Policies by agent (D155): a tab per agent, the one open in the URL, `?agent=`.
export const AGENT_PARAM = 'agent';

// The agents, those that run commands first — whose Policy has the most to say —, each in the API's
// order.
export const agentTabsOf = (view: PolicyView): ActorType[] =>
  view.agents
    .filter(({ runsCommands }) => runsCommands)
    .concat(view.agents.filter(({ runsCommands }) => !runsCommands))
    .map(({ agent }) => agent);

// The tab the URL names; for none, or one that is not an agent, the first agent that runs commands —
// the one whose Policy has the most to say —, else the first.
export const agentTabOf = (view: PolicyView, value: string | null): ActorType =>
  (
    view.agents.find(({ agent }) => agent === value) ??
    view.agents.find(({ runsCommands }) => runsCommands) ??
    view.agents[0]
  ).agent;

// The URL's parameters with the agent chosen, the others kept.
export const withAgentTab = (params: URLSearchParams, agent: ActorType): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.set(AGENT_PARAM, agent);
  return next;
};

// What the code gives one agent; the first agent's for one the view does not list.
export const grantsOf = (view: PolicyView, agent: ActorType): AgentGrantsView =>
  view.agents.find((grants) => grants.agent === agent) ?? view.agents[0];

// How many lines of the member's Policy are for an agent: its rules and its command secrets.
export const ownCountOf = (view: PolicyView, agent: ActorType): number =>
  view.rules.filter((rule) => rule.agents.includes(agent)).length +
  view.commandSecrets.filter((secret) => secret.agents.includes(agent)).length;

// The other agents a new line may also be for: every other one for a tool, the others that run
// commands for the rest.
export const alsoForOf = (
  view: PolicyView,
  agent: ActorType,
  forEveryAgent: boolean,
): ActorType[] =>
  view.agents
    .filter((grants) => grants.agent !== agent && (forEveryAgent || grants.runsCommands))
    .map((grants) => grants.agent);
