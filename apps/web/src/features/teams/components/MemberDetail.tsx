import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Async } from '@tillerly/ui/organisms/Async';
import type { useMemberActivity } from '../queries';
import { AddToTeam } from './AddToTeam';
import { MemberActions } from './MemberActions';
import { MemberAvatar } from './MemberAvatar';
import { MemberFacts } from './MemberFacts';
import { MemberTeamRow } from './MemberTeamRow';
import { OrganizationRoleField } from './OrganizationRoleField';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

interface MemberDetailProps {
  me: MeView;
  member: MemberView;
  teams: UseQueryResult<TeamView[]>;
  activity: ReturnType<typeof useMemberActivity>;
}

// The member's teams, each with their role in it, or none.
const MemberTeams = ({ me, member }: Pick<MemberDetailProps, 'me' | 'member'>) => {
  const { t } = useTranslation('teams');
  if (member.teams.length === 0) {
    return <p className="text-sm text-text-3">{t('member.noTeams')}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {member.teams.map((team) => (
        <MemberTeamRow key={team.id} me={me} member={member} team={team} />
      ))}
    </ul>
  );
};

// The member chosen: who they are, their role in the organization, their teams and the one the
// viewer may add them to, what they are doing, and at the foot what an admin does with them.
export const MemberDetail = ({ me, member, teams, activity }: MemberDetailProps) => {
  const { t } = useTranslation('teams');
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6">
        <header className="flex items-center gap-3">
          <MemberAvatar name={member.name} chosen size="lg" />
          <div className="flex min-w-0 flex-col">
            <h2 className="truncate text-lg font-semibold tracking-tight">{member.name}</h2>
            <span className="truncate text-sm text-text-3">{member.email}</span>
          </div>
        </header>
        <OrganizationRoleField me={me} member={member} />
        <section aria-label={t('member.teams')} className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{t('member.teams')}</h3>
          <MemberTeams me={me} member={member} />
          <Async query={teams}>
            {(list) => <AddToTeam me={me} member={member} teams={list} />}
          </Async>
        </section>
        <MemberFacts memberId={member.id} activity={activity} />
        <p className="text-sm text-text-2">{t('member.note')}</p>
      </div>
      <MemberActions me={me} member={member} />
    </div>
  );
};
