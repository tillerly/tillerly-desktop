import { isOrganizationAdmin, managesTeam } from '@/features/members';
import type { MeView } from '@tillerly/contracts/members/members.types';

// What the bar over the members offers for the team shown, in its order (D50): renamed by an
// organization admin, a member added by its manager. A team is made by an organization admin alone.
export type TeamAction = 'rename' | 'addMember';

const TEAM_ACTION_RULES: Record<TeamAction, (me: MeView, teamId: string) => boolean> = {
  rename: (me) => isOrganizationAdmin(me),
  addMember: managesTeam,
};

export const teamActionsOf = (me: MeView, teamId: string): TeamAction[] =>
  (Object.keys(TEAM_ACTION_RULES) as TeamAction[]).filter((action) =>
    TEAM_ACTION_RULES[action](me, teamId),
  );

export const mayMakeTeams = isOrganizationAdmin;
