import { ORGANIZATION_ROLES } from '@tillerly/contracts/members/members.constants';
import type { OrganizationRole, MeView } from '@tillerly/contracts/members/members.types';
import { isOrganizationAdmin, managesTeam } from '@/features/members';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// What an invitation of the member may name (D42, D50): the teams they manage, and the roles in the
// organization they may give.
//
// The teams an invitation of the member may name: the ones they manage (D42, D50).
export const invitableTeamsOf = (me: MeView, teams: readonly TeamView[]): TeamView[] =>
  teams.filter((team) => managesTeam(me, team.id));

// The roles in the organization an invitation of the member may give: a team admin brings people
// in as members (D42).
export const invitableRolesOf = (me: MeView): readonly OrganizationRole[] =>
  isOrganizationAdmin(me) ? ORGANIZATION_ROLES : ['member'];
