import type { z } from 'zod';
import type {
  listRunsQuerySchema,
  listTriagesQuerySchema,
  logsQuerySchema,
  spendRowSchema,
  runDetailViewSchema,
  runLogViewSchema,
  runViewSchema,
  costTotalsSchema,
  triageRunViewSchema,
  runPromptViewSchema,
  runSandboxViewSchema,
  costByActorSchema,
  runDefaultPromptViewSchema,
  runVersionPromptViewSchema,
  runFirstVersionPromptViewSchema,
} from './views.validators';

export type ListRunsQuery = z.infer<typeof listRunsQuerySchema>;

export type ListTriagesQuery = z.infer<typeof listTriagesQuerySchema>;

export type LogsQuery = z.infer<typeof logsQuerySchema>;

// A row of the sessions' spend as PostgreSQL answers it (Outcomes).
export type SpendRowRecord = z.infer<typeof spendRowSchema>;

export type RunPromptKind = RunPromptView['kind'];

export type RunDetailView = z.infer<typeof runDetailViewSchema>;

export type RunLogView = z.infer<typeof runLogViewSchema>;

export type RunView = z.infer<typeof runViewSchema>;

export type CostTotals = z.infer<typeof costTotalsSchema>;

export type TriageRunView = z.infer<typeof triageRunViewSchema>;

export type RunPromptView = z.infer<typeof runPromptViewSchema>;

export type RunSandboxView = z.infer<typeof runSandboxViewSchema>;

export type CostByActor = z.infer<typeof costByActorSchema>;

export type RunDefaultPromptView = z.infer<typeof runDefaultPromptViewSchema>;

export type RunVersionPromptView = z.infer<typeof runVersionPromptViewSchema>;

export type RunFirstVersionPromptView = z.infer<typeof runFirstVersionPromptViewSchema>;
