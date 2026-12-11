import { z } from 'zod';
import { DAY_MS } from '../common/common.constants';
import {
  calendarDaySchema,
  idParamSchema,
  periodBucketSchema,
  timeZoneSchema,
} from '../common/common.validators';
import { MAX_DAY_POINTS } from './outcomes.constants';
import { actorTypeSchema } from '../actors/actors.validators';

// Whose figures are read: the organization's, a team's, a member's.
export const outcomeScopeKindSchema = z.enum(['organization', 'team', 'member']);

// How many days from one calendar day to another, both counted.
const daysOf = (from: string, to: string): number =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS + 1;

// GET /api/outcomes (D149): a scope — the organization, a team by its id, a member by theirs
// or, with no id, the viewer —, any day to any day in the viewer's time zone, one day included, and
// how the days are grouped.
export const outcomesQuerySchema = z
  .object({
    scope: outcomeScopeKindSchema,
    id: idParamSchema.optional(),
    from: calendarDaySchema,
    to: calendarDaySchema,
    bucket: periodBucketSchema,
    tz: timeZoneSchema,
  })
  .refine((query) => query.from <= query.to, { message: 'from is after to', path: ['to'] })
  .refine((query) => query.bucket !== 'day' || daysOf(query.from, query.to) <= MAX_DAY_POINTS, {
    message: `by day, at most ${MAX_DAY_POINTS} days`,
    path: ['bucket'],
  })
  .refine((query) => query.scope !== 'team' || query.id !== undefined, {
    message: 'a team is named by its id',
    path: ['id'],
  });

// Whose figures they are: the organization (its name is GET /api/me's), a team, a member.
export const outcomeSubjectViewSchema = z.object({
  kind: outcomeScopeKindSchema,
  id: z.string(),
  name: z.string().nullable(),
});

// What one agent's sessions cost in a period or a bucket.
export const outcomeAgentSpendViewSchema = z.object({
  agent: actorTypeSchema,
  spentUsd: z.number(),
});

// The figures of a period, a bucket or a breakdown's row: the volume — what was spent, on the
// tickets merged in it over their whole life too, the sessions, the tickets merged through the
// Builder, the pull requests merged, the median time to merge — and the guardrails. A figure per
// merged ticket, and a median, is null when there is nothing to divide or to rank: the page shows
// "—", never 0.
export const outcomeFiguresViewSchema = z.object({
  spentUsd: z.number(),
  spentOnMergedUsd: z.number(),
  spentByAgent: z.array(outcomeAgentSpendViewSchema),
  sessions: z.number(),
  merged: z.number(),
  pullRequestsMerged: z.number(),
  timeToMergeMedianMs: z.number().nullable(),
  costPerMergedTicketUsd: z.number().nullable(),
  followUpsPerTicket: z.number().nullable(),
  humanActionsPerTicket: z.number().nullable(),
  interruptedSessions: z.number(),
  runnerWaitMedianMs: z.number().nullable(),
});

// A bucket of a period: its first day in the viewer's time zone (a week's Monday, a month's first),
// which for the period's first bucket may come before the period's first day.
export const outcomePointViewSchema = z.object({
  start: z.string(),
  figures: outcomeFiguresViewSchema,
});

// A period, its first and last days included: its figures and one point per bucket, every bucket
// there even when nothing happened in it.
export const outcomePeriodViewSchema = z.object({
  from: z.string(),
  to: z.string(),
  totals: outcomeFiguresViewSchema,
  series: z.array(outcomePointViewSchema),
});

// A row of the breakdown: a team of the organization, or a member of the team, over the
// period asked.
export const outcomeRowViewSchema = z.object({
  subject: outcomeSubjectViewSchema,
  figures: outcomeFiguresViewSchema,
});

// GET /api/outcomes (D149): the period asked and the previous one of the same length,
// grouped as asked in the viewer's time zone; the breakdown, by team for the
// organization, by member for a team, none for a member, sorted by what was spent; since when the
// waits for an offline Runner are known — RunBlocked was first written (D150); and the organization's
// first day in the viewer's time zone, where All time begins.
export const outcomesViewSchema = z.object({
  subject: outcomeSubjectViewSchema,
  bucket: periodBucketSchema,
  tz: z.string(),
  current: outcomePeriodViewSchema,
  previous: outcomePeriodViewSchema,
  breakdown: z.array(outcomeRowViewSchema),
  runnerWaitSince: z.string().nullable(),
  historyFrom: z.string(),
});
