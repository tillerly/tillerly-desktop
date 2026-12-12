import type { Prisma } from '../../generated/prisma/client';

// The pieces of the teams' queries (D151): a membership still open, and the index that keeps one
// open per team and member.
//
// A membership still open: the member is in the team today (D151). Every read of a team's members of
// today asks it; a row whose member left is the team's history, which Outcomes reads.
export const IN_THE_TEAM = { leftAt: null } satisfies Prisma.TeamMemberWhereInput;

// The partial unique index keeping one open row per team and member (hand-written, D151): a second
// one is a member already in the team.
export const ONE_OPEN_PER_MEMBER = 'team_members_one_open_per_member';
