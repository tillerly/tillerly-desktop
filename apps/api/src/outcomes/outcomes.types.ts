import type { z } from 'zod';
import type {
  outcomeScopeKindSchema,
  outcomesQuerySchema,
  outcomesViewSchema,
  outcomeSubjectViewSchema,
  outcomePeriodViewSchema,
  outcomeRowViewSchema,
  outcomeFiguresViewSchema,
  outcomePointViewSchema,
  outcomeAgentSpendViewSchema,
} from './outcomes.validators';

export type OutcomeScopeKind = z.infer<typeof outcomeScopeKindSchema>;

export type OutcomesQuery = z.infer<typeof outcomesQuerySchema>;

export type OutcomesView = z.infer<typeof outcomesViewSchema>;

export type OutcomeSubjectView = z.infer<typeof outcomeSubjectViewSchema>;

export type OutcomePeriodView = z.infer<typeof outcomePeriodViewSchema>;

export type OutcomeRowView = z.infer<typeof outcomeRowViewSchema>;

export type OutcomeFiguresView = z.infer<typeof outcomeFiguresViewSchema>;

export type OutcomePointView = z.infer<typeof outcomePointViewSchema>;

export type OutcomeAgentSpendView = z.infer<typeof outcomeAgentSpendViewSchema>;
