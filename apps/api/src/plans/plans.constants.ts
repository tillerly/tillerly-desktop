import type { PlanMessageRole } from './plans.types';

export const STORY_POINTS = [1, 2, 3, 5, 8, 13] as const;

// The bounds of what a plan holds, stated once for the dashboard's bodies and the planner's tools:
// a plan's or an ADR's title, a ticket draft's title and impacted service, the body of a draft (a
// ticket's description, an ADR's), and a plan's summary, brief or message.
export const TITLE_MIN_CHARS = 3;

export const PLAN_TITLE_MAX_CHARS = 150;

export const TICKET_TITLE_MAX_CHARS = 120;

export const IMPACTED_SERVICE_MAX_CHARS = 80;

export const DRAFT_BODY_MAX_CHARS = 30_000;

export const PLAN_TEXT_MAX_CHARS = 20_000;

export const TICKET_TYPES = ['story', 'task', 'bug'] as const;

export const PRIORITIES = ['Highest', 'High', 'Medium', 'Low', 'Lowest'] as const;

export const DEFAULT_PRIORITY = 'Medium';

// How many questions the planner asks in one turn: several only when they are independent, so that
// the human answers them together and the conversation needs fewer turns.
export const MAX_QUESTIONS_PER_TURN = 3;

// The other answers a question offers, beside the one the planner recommends.
export const MAX_QUESTION_OPTIONS = 3;

// Claude Code answers this when the conversation to resume no longer exists.
export const LOST_SESSION = /no conversation found|session.*not found/i;

// What a planner turn reads once it is written: the human's messages, and the dashboard's notices of a
// change of the plan made while the conversation goes on (its repositories). Each waits with no run
// until a turn takes it.
export const TURN_INPUT_ROLES: readonly PlanMessageRole[] = ['user', 'system'];

// How the dashboard tells the conversation that the plan's repositories changed: who changed
// them, and what. Read by the member on the dashboard and by the planner as `**Dashboard:** …`, so
// it names its author: the plan's owner by name, or the planner itself.
export const REPOSITORIES_NOTICE = {
  planner: 'The planner',
  added: '{author} added {names} to the plan.',
  readsOne: 'The planner reads it from its next turn.',
  readsMany: 'The planner reads them from its next turn.',
  removed: '{author} took {names} out of the plan.',
  // Between the names: "api, billing and ledger".
  comma: ', ',
  and: ' and ',
} as const;

// The status of a Builder ticket still in the flow, as Planning reads it to refuse deleting a plan
// one of whose tickets is in the Builder (D80): the Builder's own word, stated where Planning reads it.
export const BUILDER_ACTIVE = 'active';

// The Builder's plan Step, and its state once a ticket was started without a plan (D228): Planning
// reads them in the plan's Builder ticket (Against the standards).
export const BUILDER_PLAN_STEP = 'plan';
export const BUILDER_SKIPPED = 'skipped';
