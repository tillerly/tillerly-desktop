import { HOUR_MS, MINUTE_MS } from '@tillerly/contracts/common/common.constants';
import type { ExampleDay } from './outcomes.interface';

// A few days of the example's outcomes, the most recent first: the days before them are quiet.
export const EXAMPLE_DAYS: readonly ExampleDay[] = [
  {
    daysAgo: 0,
    spentByAgent: { triage: 0.42, resolver: 2.1, planner: 0.35, publisher: 0 },
    spentOnMergedUsd: 1.2,
    sessions: 5,
    merged: 1,
    pullRequestsMerged: 1,
    interruptedSessions: 0,
  },
  {
    daysAgo: 1,
    spentByAgent: { triage: 0.38, resolver: 3.4, planner: 0.8, publisher: 0.12 },
    spentOnMergedUsd: 2.6,
    sessions: 7,
    merged: 2,
    pullRequestsMerged: 2,
    interruptedSessions: 1,
  },
  {
    daysAgo: 2,
    spentByAgent: { triage: 0.4, resolver: 1.75, planner: 0, publisher: 0 },
    spentOnMergedUsd: 0,
    sessions: 3,
    merged: 0,
    pullRequestsMerged: 0,
    interruptedSessions: 0,
  },
  {
    daysAgo: 4,
    spentByAgent: { triage: 0.36, resolver: 4.05, planner: 1.1, publisher: 0.2 },
    spentOnMergedUsd: 3.3,
    sessions: 9,
    merged: 3,
    pullRequestsMerged: 3,
    interruptedSessions: 1,
  },
];

// The medians of the example, wherever a ticket was merged: from its claim to its merge, and a
// session's wait for an offline Runner.
export const TIME_TO_MERGE_MEDIAN_MS = 26 * HOUR_MS;
export const RUNNER_WAIT_MEDIAN_MS = 4 * MINUTE_MS;

// What a merged ticket of the example asked beside its first session: follow-ups and human actions.
export const FOLLOW_UPS_PER_TICKET = 1.5;
export const HUMAN_ACTIONS_PER_TICKET = 0.5;

// Since when the example knows the waits for a Runner, and its first day: 30 days before it began.
export const HISTORY_DAYS = 30;
