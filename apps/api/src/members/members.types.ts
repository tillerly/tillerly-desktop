import type { z } from 'zod';
import type { Invitee } from './members.interface';
import type {
  accessLevelSchema,
  memberRoleBodySchema,
  organizationRoleSchema,
  meViewSchema,
  memberViewSchema,
  meMemberViewSchema,
  meTenantViewSchema,
  memberTeamViewSchema,
} from './members.validators';

export type OrganizationRole = z.infer<typeof organizationRoleSchema>;

export type MemberRoleBody = z.infer<typeof memberRoleBodySchema>;

// Who a route of the dashboard admits (D51): any user signed in (their own profile, accepting an
// invitation), a member of an organization (its people: teams, members, invitations), or a member
// of a team — the default, every route of the work.
export type AccessLevel = z.infer<typeof accessLevelSchema>;

// Each member's teams, by member id (TeamMemberships).
export type MemberTeamsOf = ReadonlyMap<string, MemberTeamView[]>;

// A member as the members' own table holds them, before their teams are asked for.
export type MemberRecord = Omit<MemberView, 'teams'>;

export type InviteeRecord = Omit<Invitee, 'teamIds'>;

export type MeView = z.infer<typeof meViewSchema>;

export type MemberView = z.infer<typeof memberViewSchema>;

export type MeMemberView = z.infer<typeof meMemberViewSchema>;

export type MeTenantView = z.infer<typeof meTenantViewSchema>;

export type MemberTeamView = z.infer<typeof memberTeamViewSchema>;
