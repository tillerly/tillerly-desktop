import type { RunTrigger } from '../../runs/runs.types';

// How often the plans whose implementation was requested start their ready tickets.
export const PLAN_IMPLEMENTATION_MS = 30_000;

// The loop's name: its @Interval's, first in each of its lines.
export const PLAN_IMPLEMENTATION = 'plan-implementation';

// Why a session the implementation starts was queued (CONTEXT.md, Trigger): the implementation of a
// plan is the schedule's — Implement, a revision published, the loop's later starts —; the resolver
// session of a Builder ticket started without a plan is the member's own Start, "Started by you".
export const IMPLEMENTATION_TRIGGER: RunTrigger = 'schedule';

export const START_TRIGGER: RunTrigger = 'manual';
