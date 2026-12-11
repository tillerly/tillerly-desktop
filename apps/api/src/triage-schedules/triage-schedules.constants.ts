import type { TriageWindowHours } from './triage-schedules.types';

// How often a new triage schedule runs once a member turns it on.
export const DEFAULT_TRIAGE_INTERVAL_HOURS = 4;

// How far back a member's triage may read a project's errors, at most (D60), and how far it
// reads when they chose nothing: on its schedule, and when they start one by hand.
export const TRIAGE_WINDOW_HOURS = [1, 4, 12, 24, 48] as const;
export const DEFAULT_TRIAGE_WINDOW_HOURS: TriageWindowHours = 24;
