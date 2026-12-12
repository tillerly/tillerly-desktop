import { describe, expect, test } from 'vitest';
import { costBarsOf } from './cost-bars';

// `costBarsOf`: the cost of the last 7 days by agent as bars — the planner, the resolvers, the
// triage and the publisher, the costliest full and the others by their share —, every bar empty
// when no agent cost anything.
describe('costBarsOf', () => {
  test('Given the last 7 days by agent, when the bars are drawn, then the planner, the resolvers, the triage and the publisher, the costliest full and the others by their share', () => {
    expect(costBarsOf({ triage: 3, resolver: 16, planner: 20, publisher: 0 })).toEqual([
      { type: 'planner', usd: 20, share: 100 },
      { type: 'resolver', usd: 16, share: 80 },
      { type: 'triage', usd: 3, share: 15 },
      { type: 'publisher', usd: 0, share: 0 },
    ]);
  });

  test('Given no agent that cost anything, when the bars are drawn, then every bar is empty', () => {
    expect(
      costBarsOf({ triage: 0, resolver: 0, planner: 0, publisher: 0 }).map((bar) => bar.share),
    ).toEqual([0, 0, 0, 0]);
  });
});
