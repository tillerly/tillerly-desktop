import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import type { MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// What a member's row of Settings › Teams says beside their name: their role, where their Runner
// is, and what they are doing once the activity is read (D147).
//
// The role a member's row says: the organization's admin first, then the admin of a team — the
// team shown, or any when every member is —, else a member.
export type MemberRoleWord = 'organizationAdmin' | 'teamAdmin' | 'member';

const adminsATeam = (member: MemberView, team: TeamView | null): boolean =>
  member.teams.some((their) => their.role === 'admin' && (team === null || their.id === team.id));

const ROLE_WORD_RULES: readonly [
  MemberRoleWord,
  (member: MemberView, team: TeamView | null) => boolean,
][] = [
  ['organizationAdmin', (member) => member.role === 'admin'],
  ['teamAdmin', adminsATeam],
];

export const roleWordOf = (member: MemberView, team: TeamView | null): MemberRoleWord =>
  ROLE_WORD_RULES.find(([, holds]) => holds(member, team))?.[0] ?? 'member';

// Where a member's Runner is: none paired, connected now, or not.
export type MemberRunnerState = 'online' | 'offline' | 'notPaired';

export const runnerStateOf = ({ runner }: MemberActivityView): MemberRunnerState => {
  if (runner === null) {
    return 'notPaired';
  }
  return runner.online ? 'online' : 'offline';
};

// What a member is doing, once the activity is read: nothing while it is not, or for a member it
// does not hold yet (one who joined since).
export const activityOf = (
  activity: readonly MemberActivityView[] | undefined,
  memberId: string,
): MemberActivityView | null => activity?.find((one) => one.memberId === memberId) ?? null;
