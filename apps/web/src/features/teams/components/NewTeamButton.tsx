import { PlusIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import { useCreateTeam } from '../queries';
import { TeamNameDialog } from './TeamNameDialog';

// An organization admin makes a team (D50); the dialog opens empty each time.
export const NewTeamButton = () => {
  const { t } = useTranslation('teams');
  const create = useCreateTeam();
  return (
    <TeamNameDialog
      trigger={
        <Button variant="outline" size="sm">
          <PlusIcon data-icon="inline-start" />
          {t('actions.newTeam')}
        </Button>
      }
      onOpen={create.reset}
      title={t('teamName.newTitle')}
      submitLabel={t('teamName.create')}
      initialName=""
      onSubmit={(body, saved) =>
        create.mutate(body, {
          onSuccess: (team) => {
            toast.success(t('teamName.created', { name: team.name }));
            saved();
          },
        })
      }
      busy={create.isPending}
      error={create.error}
    />
  );
};
