import { z } from 'zod';
import { idParamSchema } from '../common/common.validators';
import { organizationRoleSchema } from '../members/members.validators';
import { teamRoleSchema } from '../teams/teams.validators';
import { passwordSchema, userEmailSchema, userNameSchema } from '../users/users.validators';

// An invitation into the organization, with its role, and optionally into one of its teams with a
// role there (D37): a team and its role go together.
export const createInvitationBodySchema = z
  .object({
    email: userEmailSchema,
    organizationRole: organizationRoleSchema,
    teamId: z.string().min(1).optional(),
    teamRole: teamRoleSchema.optional(),
  })
  .refine((body) => (body.teamId === undefined) === (body.teamRole === undefined), {
    message: 'A team needs its role, and a role its team',
    path: ['teamRole'],
  });

const invitationTokenSchema = z.string().min(1).max(200);

// The token of an invitation's link: to accept it signed in, or to read what it offers before (D115).
export const acceptInvitationBodySchema = z.object({ token: invitationTokenSchema });

export const lookupInvitationBodySchema = acceptInvitationBodySchema;

// A person with no account who joins from an invitation's link (D115): their name and the password
// they choose; their email is the invitation's.
export const joinInvitationBodySchema = z.object({
  token: invitationTokenSchema,
  name: userNameSchema,
  password: passwordSchema,
});

export const invitationIdParamSchema = idParamSchema;

// An open invitation as the dashboard shows it. Never its token: its link is read on its own.
export const invitationViewSchema = z.object({
  id: z.string(),
  email: z.string(),
  organizationRole: organizationRoleSchema,
  team: z
    .object({
      id: z.string(),
      name: z.string(),
      role: teamRoleSchema,
    })
    .nullable(),
  // Who invited; null for an invitation the platform made, by a super admin (D114).
  invitedBy: z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
    })
    .nullable(),
  expiresAt: z.string(),
  createdAt: z.string(),
});

// A new invitation, and its link.
export const createdInvitationViewSchema = z.object({
  invitation: invitationViewSchema,
  url: z.string(),
});

// The link of an open invitation, which the inviter copies and sends (D43).
export const invitationLinkViewSchema = z.object({
  url: z.string(),
});

// Where an accepted invitation put the user.
export const acceptedInvitationViewSchema = z.object({
  organizationId: z.string(),
  teamId: z.string().nullable(),
});

// What an open invitation offers, read by its link's token before the person signs in or joins
// (D115): into which organization and team, with which roles, for which email, and whether that email
// has an account already — then the person signs in to accept, else they join with a password.
export const invitationOfferViewSchema = z.object({
  organizationName: z.string(),
  organizationRole: organizationRoleSchema,
  teamName: z.string().nullable(),
  teamRole: teamRoleSchema.nullable(),
  email: z.string(),
  hasAccount: z.boolean(),
});

// The list GET /api/invitations answers.
export const invitationViewsSchema = z.array(invitationViewSchema);
