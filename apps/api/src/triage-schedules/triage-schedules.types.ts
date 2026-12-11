import type { z } from 'zod';
import type { triageBodySchema, triageWindowHoursSchema } from './triage-schedules.validators';

// How far back a triage reads, at most: one of TRIAGE_WINDOW_HOURS.
export type TriageWindowHours = z.infer<typeof triageWindowHoursSchema>;

export type TriageBody = z.infer<typeof triageBodySchema>;
