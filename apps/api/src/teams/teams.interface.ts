import type { CurrentMember } from '../members/members.interface';
import type { TeamRole } from './teams.types';

// A team of an organization, written by its id when it is missing.
export interface TeamInput {
  id: string;
  organizationId: string;
  name: string;
}

// A member in a team with a role, written when it is missing.
export interface TeamMembershipInput {
  teamId: string;
  memberId: string;
  role: TeamRole;
}

// What managing a team's members is decided on (D50): the team and the member, each of the
// manager's organization or not found (D40).
export interface TeamManagementFacts {
  manager: CurrentMember;
  teamId: string;
  teamFound: boolean;
  memberId: string;
  memberFound: boolean;
}

// A member's stay in a team, open while `leftAt` is null (D151): what Outcomes counts a team by, on
// the days its members were in it.
export interface TeamStayRecord {
  teamId: string;
  teamName: string;
  memberId: string;
  memberName: string;
  joinedAt: Date;
  leftAt: Date | null;
}
