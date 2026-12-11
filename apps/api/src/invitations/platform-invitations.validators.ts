import { z } from 'zod';
import { organizationRoleSchema } from '../members/members.validators';
import { userEmailSchema } from '../users/users.validators';

// The invitations the platform makes, the control panel's alone: never published with the dashboard's
// contracts.

// POST /api/platform/organizations/:organizationId/invitations: an invitation a super admin makes into
// an organization (D114) — its role there, never a team: the organization's admin makes the teams
// (D50).
export const platformInvitationBodySchema = z.object({
  email: userEmailSchema,
  organizationRole: organizationRoleSchema,
});
