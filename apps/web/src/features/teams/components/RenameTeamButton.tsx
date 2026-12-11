import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { useRenameTeam } from '../queries';
import { TeamNameDialog } from './TeamNameDialog';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// An organization admin renames a team (D50).
export const RenameTeamButton = ({ team }: { team: TeamView }) => {
  const { t } = useTranslation('teams');
  const rename = useRenameTeam();
  return (
    <TeamNameDialog
      trigger={
        <Button variant="ghost" size="sm" aria-label={t('team.renameLabel', { name: team.name })}>
          {t('team.rename')}
        </Button>
      }
      onOpen={rename.reset}
      title={t('teamName.renameTitle', { name: team.name })}
      submitLabel={t('teamName.save')}
      initialName={team.name}
      onSubmit={(body, saved) => rename.mutate({ id: team.id, body }, { onSuccess: saved })}
      busy={rename.isPending}
      error={rename.error}
    />
  );
};
