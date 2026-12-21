import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusySelect } from '@tillerly/ui/molecules/BusySelect';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { teamsToJoinOf } from '../member-detail';
import { useSetTeamMember } from '../queries';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// No team chosen yet: the select's first line, which it goes back to once one is.
const NONE = '';

interface AddToTeamProps {
  me: MeView;
  member: MemberView;
  teams: readonly TeamView[];
}

// The member put in a team the viewer manages and they are not in, as a member of it (D50): their role
// changes on its row afterwards. Nothing when there is none.
export const AddToTeam = ({ me, member, teams }: AddToTeamProps) => {
  const { t } = useTranslation('teams');
  const add = useSetTeamMember();
  const joinable = teamsToJoinOf(me, member, teams);
  if (joinable.length === 0) {
    return null;
  }
  // The first line is disabled: what is chosen is always a team.
  const join = (teamId: string) =>
    add.mutate(
      { teamId, memberId: member.id, body: { role: 'member' } },
      {
        onSuccess: (team) => toast.success(t('team.added', { name: member.name, team: team.name })),
      },
    );
  return (
    <FormField label={t('member.addToTeam')}>
      {(id) => (
        <>
          <BusySelect
            id={id}
            className="w-full"
            value={NONE}
            busy={add.isPending}
            onChange={(event) => join(event.target.value)}
          >
            <NativeSelectOption value={NONE} disabled>
              {t('member.chooseTeam')}
            </NativeSelectOption>
            {joinable.map((team) => (
              <NativeSelectOption key={team.id} value={team.id}>
                {team.name}
              </NativeSelectOption>
            ))}
          </BusySelect>
          <ErrorNotice error={add.error} />
        </>
      )}
    </FormField>
  );
};
