import type { z } from 'zod';
import type {
  reassignBodySchema,
  planAssigneesViewSchema,
  reassignMovesViewSchema,
  assigneeViewSchema,
} from './reassign.validators';

export type ReassignBody = z.infer<typeof reassignBodySchema>;

export type PlanAssigneesView = z.infer<typeof planAssigneesViewSchema>;

export type ReassignMovesView = z.infer<typeof reassignMovesViewSchema>;

export type AssigneeView = z.infer<typeof assigneeViewSchema>;
