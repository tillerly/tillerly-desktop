import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { mayMakeTeams, teamActionsOf, type TeamAction } from '../team-actions';
import { ALL_MEMBERS, teamFilterOptionsOf } from '../team-filter';
import { AddTeamMember } from './AddTeamMember';
import { NewTeamButton } from './NewTeamButton';
import { RenameTeamButton } from './RenameTeamButton';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

const TEAM_ACTION: Record<TeamAction, ComponentType<{ team: TeamView }>> = {
  rename: RenameTeamButton,
  addMember: AddTeamMember,
};

// What is done with the team shown, by whom may (D50); nothing while every member is.
const TeamActions = ({ me, team }: { me: MeView; team: TeamView | null }) => {
  if (team === null) {
    return null;
  }
  return teamActionsOf(me, team.id).map((action) => {
    const Action = TEAM_ACTION[action];
    return <Action key={action} team={team} />;
  });
};

interface TeamBarProps {
  me: MeView;
  teams: readonly TeamView[];
  members: readonly MemberView[];
  // The team the members are filtered by; none for every member.
  team: TeamView | null;
  onFilter: (value: string) => void;
}

// The members shown — everyone, or one team's —, New team for an organization admin, then what is
// done with the team shown.
export const TeamBar = ({ me, teams, members, team, onFilter }: TeamBarProps) => {
  const { t } = useTranslation('teams');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        size="sm"
        label={t('filter.label')}
        options={teamFilterOptionsOf(teams, members)}
        value={team?.id ?? ALL_MEMBERS}
        onChange={onFilter}
      />
      {mayMakeTeams(me) && <NewTeamButton />}
      <TeamActions me={me} team={team} />
    </div>
  );
};
