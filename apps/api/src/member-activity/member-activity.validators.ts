import { z } from 'zod';
import { memberRunnerViewSchema } from '../runners/runners.validators';

// What a member is doing, as Settings › Teams shows it beside their row: their Runner —
// null when none is paired —, their projects enabled, their active Builder tickets and what their
// sessions cost in the last 7 days.
export const memberActivityViewSchema = z.object({
  memberId: z.string(),
  runner: memberRunnerViewSchema.nullable(),
  enabledProjects: z.number(),
  activeBuilderTickets: z.number(),
  costLast7DaysUsd: z.number(),
});

// The list GET /api/members/activity answers.
export const memberActivityViewsSchema = z.array(memberActivityViewSchema);
