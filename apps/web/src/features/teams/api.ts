import type { TeamBody, TeamMemberBody, TeamView } from '@tillerly/contracts/teams/teams.types';
import { http } from '@/lib/http/client';
import type { DeactivationView } from '@tillerly/contracts/deactivation/deactivation.types';
import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';

// One function per endpoint of Settings › Teams, typed by the API's contract: the teams, a new one,
// its name, a member put in one with a role or taken out, a member's deactivation (D74), and what
// every member is doing (D147).
export const listTeams = () => http.get<TeamView[]>('/teams');

export const createTeam = (body: TeamBody) => http.post<TeamView>('/teams', body);

export const renameTeam = ({ id, body }: { id: string; body: TeamBody }) =>
  http.patch<TeamView>(`/teams/${id}`, body);

export const setTeamMember = ({
  teamId,
  memberId,
  body,
}: {
  teamId: string;
  memberId: string;
  body: TeamMemberBody;
}) => http.put<TeamView>(`/teams/${teamId}/members/${memberId}`, body);

export const removeTeamMember = ({ teamId, memberId }: { teamId: string; memberId: string }) =>
  http.delete<TeamView>(`/teams/${teamId}/members/${memberId}`);

// A member's deactivation (D74): what keeps them, read when its dialog opens, then the write.
export const getMemberDeactivation = (id: string) =>
  http.get<DeactivationView>(`/members/${id}/deactivation`);

export const deactivateMember = (id: string) => http.post<void>(`/members/${id}/deactivate`);

// What every member of the organization is doing (D147): their Runner, projects, tickets and cost.
export const listMemberActivity = () => http.get<MemberActivityView[]>('/members/activity');
