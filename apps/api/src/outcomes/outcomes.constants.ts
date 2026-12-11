import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { actorTypeSchema } from '../actors/actors.validators';
import type { ActorType } from '../actors/actors.types';
import type { RunBlockedCode } from '../runs/runs.types';

// The most points a chart by day shows: a year, a leap one included. Beyond it, by week or
// month.
export const MAX_DAY_POINTS = 366;

// The group of the scope's own figures, beside the groups of its breakdown's rows (a team's id, a
// member's id).
export const TOTAL_GROUP = 'total';

// The agents a period's spend is split among, in the order the dashboard shows them.
export const OUTCOME_AGENTS: readonly ActorType[] = actorTypeSchema.options;

// The endings of a session that its Runner or the service broke, never its harness: the interrupted
// sessions of the guardrails (online.md#why).
export const INTERRUPTED_ENDINGS: readonly string[] = [
  RUN_ENDINGS.interrupted,
  RUN_ENDINGS.runnerStopped,
  RUN_ENDINGS.runnerRevoked,
];

// The wait Outcomes counts: for the owner's Runner, paired and offline (D150). A Runner not paired is
// a setup to finish, not a laptop closed.
export const OFFLINE_WAIT: RunBlockedCode = 'runner_offline';
