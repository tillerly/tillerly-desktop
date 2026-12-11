import type { z } from 'zod';
import type {
  deactivationViewSchema,
  liveWorkViewSchema,
  livePlanViewSchema,
} from './deactivation.validators';

export type DeactivationView = z.infer<typeof deactivationViewSchema>;

export type LiveWorkView = z.infer<typeof liveWorkViewSchema>;

export type LivePlanView = z.infer<typeof livePlanViewSchema>;
