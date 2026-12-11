import type { MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// The members of the organization a team does not have yet: those a manager can add to it. One
// deactivated is in no team, and an invitation, not a team, brings them back (D74).
export const membersOutsideOf = (team: TeamView, members: readonly MemberView[]): MemberView[] => {
  const inside = new Set(team.members.map((member) => member.memberId));
  return members.filter((member) => !inside.has(member.id) && !member.deactivated);
};
