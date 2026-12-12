import { managesTeam } from '@/features/members';
import { listedOf } from '@/lib/pages/selection';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// The detail pane of Settings › Teams: the member it shows, whether the viewer changes their place
// in a team, the teams the viewer may put them in, and how many members are still there.
//
// The member the detail pane shows: the URL's, among every member — a filter does not hide
// the one chosen —, else the first the list shows.
export const chosenMemberOf = (
  id: string | null,
  members: readonly MemberView[],
  shown: readonly MemberView[],
): MemberView | null => {
  if (id === null) {
    return shown[0] ?? null;
  }
  return listedOf(id, members);
};

// Whether the viewer changes the member's place in a team: its manager (D50), of a member still
// there — one deactivated is in no team, and only an invitation brings them back (D74).
export const managesMemberIn = (me: MeView, member: MemberView, teamId: string): boolean =>
  managesTeam(me, teamId) && !member.deactivated;

// The teams the viewer may put the member in: those they manage that the member is not in yet.
export const teamsToJoinOf = (
  me: MeView,
  member: MemberView,
  teams: readonly TeamView[],
): TeamView[] =>
  teams.filter(
    (team) =>
      managesMemberIn(me, member, team.id) && !member.teams.some((their) => their.id === team.id),
  );

// How many of the organization's members are still there: the header's count.
export const membersStillThereOf = (members: readonly MemberView[]): number =>
  members.filter((member) => !member.deactivated).length;
