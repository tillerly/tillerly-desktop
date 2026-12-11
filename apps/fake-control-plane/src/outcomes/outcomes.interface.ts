import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  OutcomeSubjectView,
  OutcomesQuery,
} from '@tillerly/contracts/outcomes/outcomes.types';
import type { PersonInTenant } from '../world/world.interface';

// One day of the example's outcomes, counted back from the day the world began: what each agent spent,
// the sessions, the tickets and pull requests merged, the sessions interrupted.
export interface ExampleDay {
  daysAgo: number;
  spentByAgent: Record<ActorType, number>;
  spentOnMergedUsd: number;
  sessions: number;
  merged: number;
  pullRequestsMerged: number;
  interruptedSessions: number;
}

// The sums of some example days, before the figures are shaped.
export interface DaySums {
  spentByAgent: Record<ActorType, number>;
  spentOnMergedUsd: number;
  sessions: number;
  merged: number;
  pullRequestsMerged: number;
  interruptedSessions: number;
}

// What an outcomes' read is built from: the query parsed and who asks.
export interface OutcomesAsked {
  query: OutcomesQuery;
  person: PersonInTenant;
}

// A row of the breakdown before its figures: whose, and its share of the scope's.
export interface BreakdownShare {
  subject: OutcomeSubjectView;
  share: number;
}
