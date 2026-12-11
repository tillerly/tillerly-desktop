import type { z } from 'zod';
import type {
  teamBodySchema,
  teamMemberBodySchema,
  teamRoleSchema,
  teamViewSchema,
  teamMemberViewSchema,
} from './teams.validators';

export type TeamRole = z.infer<typeof teamRoleSchema>;

export type TeamBody = z.infer<typeof teamBodySchema>;

export type TeamMemberBody = z.infer<typeof teamMemberBodySchema>;

export type TeamView = z.infer<typeof teamViewSchema>;

export type TeamMemberView = z.infer<typeof teamMemberViewSchema>;
