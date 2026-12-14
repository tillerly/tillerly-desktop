import { SETTINGS_PATH } from '@/lib/pages/paths/frame';

// The section of Settings where the organization's people are: its teams, members and invitations.
export const TEAMS_PATH = `${SETTINGS_PATH}/teams`;

// A member chosen on Settings › Teams, shown in the detail pane.
export const TEAM_MEMBER_ROUTE = `${TEAMS_PATH}/members/:id`;

// The team the members are filtered by, in the URL: none is every member.
export const TEAM_PARAM = 'team';

// A member's path, keeping the team the list is filtered by.
export const teamMemberPath = (id: string, teamId: string | null): string => {
  const path = `${TEAMS_PATH}/members/${id}`;
  if (teamId === null) {
    return path;
  }
  return `${path}?${new URLSearchParams([[TEAM_PARAM, teamId]]).toString()}`;
};
