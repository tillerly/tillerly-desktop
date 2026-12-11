import { z } from 'zod';
import { idParamSchema } from '../common/common.validators';
import { userEmailSchema, userNameSchema, userProfileSchema } from '../users/users.validators';
import { organizationViewSchema } from '../organizations/organizations.validators';
import { invitationViewSchema } from '../invitations/invitations.validators';
import { organizationRoleSchema } from '../members/members.validators';

// The ids a platform route names: an organization's, and an invitation's in it.
export const platformOrganizationIdParamSchema = idParamSchema;
export const platformInvitationIdParamSchema = idParamSchema;
export const platformMemberIdParamSchema = idParamSchema;

// A super admin the platform makes (D116): their email and their name.
export const createSuperAdminBodySchema = z.object({
  email: userEmailSchema,
  name: userNameSchema,
});

export const platformSuperAdminIdParamSchema = idParamSchema;

// An organization in the platform's list (D114): how many admins and members it has (not
// deactivated), how many teams and open invitations.
export const platformOrganizationSummarySchema = organizationViewSchema.extend({
  admins: z.number(),
  members: z.number(),
  teams: z.number(),
  openInvitations: z.number(),
});

// A person of an organization, as the platform sees them (D35): never their work.
export const platformPersonViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: organizationRoleSchema,
  deactivated: z.boolean(),
});

// A team of an organization, as the platform sees it: its name and how many members it has.
export const platformTeamViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  members: z.number(),
});

// An organization's registry (D35, D114): its people, its teams, its open invitations — whoever made
// them. Never its projects, runs, tickets, plans or credentials.
export const platformOrganizationRegistrySchema = organizationViewSchema.extend({
  people: z.array(platformPersonViewSchema),
  teams: z.array(platformTeamViewSchema),
  invitations: z.array(invitationViewSchema),
});

// A super admin made (D116), and the password link they choose their password with: shown once.
export const createdSuperAdminViewSchema = z.object({
  superAdmin: userProfileSchema,
  url: z.string(),
});
