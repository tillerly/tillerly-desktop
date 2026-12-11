import type { OrganizationRole } from '@tillerly/contracts/members/members.types';
import type { TeamRole } from '@tillerly/contracts/teams/teams.types';
import type { ParseKeys } from 'i18next';
import type { GroupKey } from '@/lib/i18n/keys';

export type MembersKey = ParseKeys<'members'>;

// A role, in the organization or in a team: the teams and the invitations say them with these words.
export const ORGANIZATION_ROLE: Record<OrganizationRole, GroupKey<'members', 'roles'>> = {
  admin: 'roles.admin',
  member: 'roles.member',
};

export const TEAM_ROLE: Record<TeamRole, GroupKey<'members', 'roles'>> = {
  admin: 'roles.admin',
  member: 'roles.member',
};
