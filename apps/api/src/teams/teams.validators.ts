import { z } from 'zod';
import { idParamSchema } from '../common/common.validators';

// A member's role in a team: an admin invites into it and manages its members (D50).
export const teamRoleSchema = z.enum(['admin', 'member']);

// A team's name, unique in its organization.
export const teamNameSchema = z.string().trim().min(1).max(80);

export const teamBodySchema = z.object({ name: teamNameSchema });

export const teamMemberBodySchema = z.object({ role: teamRoleSchema });

export const teamIdParamSchema = idParamSchema;

// A member of a team, as Settings › Teams lists them.
export const teamMemberViewSchema = z.object({
  memberId: z.string(),
  name: z.string(),
  email: z.string(),
  role: teamRoleSchema,
});

// A team with its members, by name.
export const teamViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  members: z.array(teamMemberViewSchema),
});

// The list GET /api/teams answers.
export const teamViewsSchema = z.array(teamViewSchema);
