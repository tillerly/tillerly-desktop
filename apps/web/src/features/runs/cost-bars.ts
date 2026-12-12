import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { CostByActor } from '@tillerly/contracts/runs/views/views.types';

// What each agent cost in the last 7 days as a bar, in the design's order of the agents: its cost
// and its share, the agent that cost the most filling its bar.
//
// A bar of the cost by agent: the agent, what it cost, and its share of the bar — the agent
// that cost the most fills it.
export interface CostBar {
  type: ActorType;
  usd: number;
  share: number;
}

// The agents in the order the design lists them: the planner, the resolvers, the triage, the publisher.
const COST_ORDER: readonly ActorType[] = ['planner', 'resolver', 'triage', 'publisher'];

const FULL = 100;

// What each agent cost in the last 7 days, as a bar each; every bar empty when none cost anything.
export const costBarsOf = (byActor: CostByActor): CostBar[] => {
  const most = COST_ORDER.reduce((highest, type) => Math.max(highest, byActor[type]), 0);
  return COST_ORDER.map((type) => ({
    type,
    usd: byActor[type],
    share: most > 0 ? (byActor[type] / most) * FULL : 0,
  }));
};
