import type { z } from 'zod';
import type {
  createSuperAdminBodySchema,
  createdSuperAdminViewSchema,
  platformOrganizationSummarySchema,
  platformOrganizationRegistrySchema,
  platformPersonViewSchema,
  platformTeamViewSchema,
} from './platform.validators';

export type CreateSuperAdminBody = z.infer<typeof createSuperAdminBodySchema>;

// Who calls the platform's routes (D116): a super admin with the platform's token, from the
// server, or signed in, from the dashboard — the local access policy keeps each to its side.
export type PlatformCaller = 'token' | 'signIn';

export type PlatformOrganizationSummary = z.infer<typeof platformOrganizationSummarySchema>;

export type PlatformOrganizationRegistry = z.infer<typeof platformOrganizationRegistrySchema>;

export type PlatformPersonView = z.infer<typeof platformPersonViewSchema>;

export type PlatformTeamView = z.infer<typeof platformTeamViewSchema>;

export type CreatedSuperAdminView = z.infer<typeof createdSuperAdminViewSchema>;
