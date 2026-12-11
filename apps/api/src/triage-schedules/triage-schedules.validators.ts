import { z } from 'zod';
import { DEFAULT_TRIAGE_WINDOW_HOURS, TRIAGE_WINDOW_HOURS } from './triage-schedules.constants';

// How far back a triage reads, at most: one of TRIAGE_WINDOW_HOURS.
export const triageWindowHoursSchema = z.literal(TRIAGE_WINDOW_HOURS);

// A window read back from the database: the column holds any integer, and one that is not among
// TRIAGE_WINDOW_HOURS reads as the default, as the select can show it.
export const storedTriageWindowHoursSchema = triageWindowHoursSchema.catch(
  DEFAULT_TRIAGE_WINDOW_HOURS,
);

// A project's triage: off (null), or every N hours, and how far back it reads, whether it is on or
// off — a triage by hand reads it too; left out, it stays as it is. Only a project with logs can turn
// it on.
export const triageBodySchema = z.object({
  everyHours: z.number().int().min(1).max(168).nullable(),
  maxWindowHours: triageWindowHoursSchema.optional(),
});
