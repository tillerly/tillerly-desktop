import type { OrganizationRoleCount } from '../members/members.interface';
import type { MemberView } from '../members/members.types';
import type { OrganizationCount } from '../organizations/organizations.interface';
import type { InvitationView } from '../invitations/invitations.types';
import type { OrganizationView } from '../organizations/organizations.types';
import type { TeamView } from '../teams/teams.types';

// What every organization is counted by, each family's count of its own rows.
export interface PlatformCounts {
  roles: readonly OrganizationRoleCount[];
  teams: readonly OrganizationCount[];
  invitations: readonly OrganizationCount[];
}

// What an organization's registry is made of, each family's read of its own rows.
export interface PlatformRegistryFacts {
  organization: OrganizationView;
  members: readonly MemberView[];
  teams: readonly TeamView[];
  invitations: InvitationView[];
}
