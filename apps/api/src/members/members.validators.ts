import { z } from 'zod';
import { idParamSchema } from '../common/common.validators';
import { userProfileSchema } from '../users/users.validators';
import { teamRoleSchema } from '../teams/teams.validators';
import { tenantKindSchema } from '../tenants/tenants.validators';
import { entitlementSchema } from '../entitlements/entitlements.validators';

// A member's role in their organization: an admin manages its people — the teams, who is in each,
// the roles (D50).
export const organizationRoleSchema = z.enum(['admin', 'member']);

export const memberRoleBodySchema = z.object({ role: organizationRoleSchema });

export const memberIdParamSchema = idParamSchema;

export const accessLevelSchema = z.enum(['user', 'member', 'team']);

// The organization of the member the signed-in user is, and their role in it.
const meOrganizationViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: organizationRoleSchema,
});

// A team a member is in, with their role in it.
export const memberTeamViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: teamRoleSchema,
});

// The member the signed-in user is: their organization, their role in it, their teams.
export const meMemberViewSchema = z.object({
  id: z.string(),
  organization: meOrganizationViewSchema,
  teams: z.array(memberTeamViewSchema),
});

// A tenant the signed-in user is a member of: their own — no name, no role; the dashboard
// says "Personal" — or their organization, its name and their role in it; and their member in it,
// what a piece of work's owner is compared with in that tenant (D69).
export const meTenantViewSchema = z.object({
  id: z.string(),
  memberId: z.string(),
  kind: tenantKindSchema,
  name: z.string().nullable(),
  role: organizationRoleSchema.nullable(),
});

// Who is asking, for the dashboard (D52): the user, their member of an organization — null for a
// person who has not joined one —, and every tenant they are a member of, their own first.
export const meViewSchema = z.object({
  user: userProfileSchema,
  // A super admin, whom the dashboard opens on the control panel (D116): never a member.
  superAdmin: z.boolean(),
  member: meMemberViewSchema.nullable(),
  tenants: z.array(meTenantViewSchema),
  // What they may use of Tillerly (D185), in the enum's order: the dashboard shows no entry of
  // the phase 2 without `online`, and never decides it — the API refuses it anyway.
  entitlements: z.array(entitlementSchema),
});

export const memberViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: organizationRoleSchema,
  deactivated: z.boolean(),
  teams: z.array(memberTeamViewSchema),
});

// The list GET /api/members answers.
export const memberViewsSchema = z.array(memberViewSchema);
