import type { MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';
import type { SegmentedOption } from '@tillerly/ui/molecules/Segmented';
import { i18n } from '@/lib/i18n/i18n';
import { TEAM_PARAM } from '@/lib/pages/paths/teams';

// The filter by team of Settings › Teams: every member or one team's, the team the URL names, the
// members it shows, its options, and the URL's parameters when it changes.
//
// Every member, among the filter's options: no team's id is it.
export const ALL_MEMBERS = 'all';

// The team the URL names, once the teams are read and it is among them; else none, every member.
export const filterTeamOf = (
  param: string | null,
  teams: readonly TeamView[] | undefined,
): TeamView | null => teams?.find((team) => team.id === param) ?? null;

const isInTeam = (member: MemberView, teamId: string): boolean =>
  member.teams.some((team) => team.id === teamId);

// The members the list shows: every one, or the team's, in the API's order (the deactivated last).
export const membersShownOf = (
  members: readonly MemberView[],
  team: TeamView | null,
): MemberView[] => members.filter((member) => team === null || isInTeam(member, team.id));

// Everyone, then each team by name, each with how many it shows.
export const teamFilterOptionsOf = (
  teams: readonly TeamView[],
  members: readonly MemberView[],
): SegmentedOption[] => {
  const everyone: SegmentedOption[] = [
    {
      value: ALL_MEMBERS,
      label: i18n.t('teams:filter.all', { count: members.length }),
    },
  ];
  return everyone.concat(
    teams.map((team) => ({
      value: team.id,
      label: i18n.t('teams:filter.team', {
        name: team.name,
        count: membersShownOf(members, team).length,
      }),
    })),
  );
};

// The URL once an option is chosen: the team's id, or none for everyone. The option chosen pressed
// again (Segmented's '') changes nothing.
export const filteredParamsOf = (current: URLSearchParams, value: string): URLSearchParams => {
  const next = new URLSearchParams(current);
  if (value === '') {
    return next;
  }
  next.delete(TEAM_PARAM);
  if (value !== ALL_MEMBERS) {
    next.set(TEAM_PARAM, value);
  }
  return next;
};
