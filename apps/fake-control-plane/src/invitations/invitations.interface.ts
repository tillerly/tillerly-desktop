import type { OrganizationRole } from '@tillerly/contracts/members/members.types';
import type { TeamRole } from '@tillerly/contracts/teams/teams.types';

// An open invitation of the fake (D37, D42): the organization it is into, its token — the link's,
// kept in clear: the fake holds no real secret —, its email and roles, its team if any, who invited,
// and when.
export interface FakeInvitation {
  id: string;
  tenantId: string;
  token: string;
  email: string;
  organizationRole: OrganizationRole;
  team: InvitedTeam | null;
  invitedBy: string | null;
  expiresAt: string;
  createdAt: string;
}

// The team an invitation is into, and the role there.
export interface InvitedTeam {
  id: string;
  role: TeamRole;
}
