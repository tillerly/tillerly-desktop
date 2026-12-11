import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsMine } from '@/features/members';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { DELETE_ACTION } from '../labels';
import { removalOf } from '../past-triages';
import { useRemoveTriage } from '../queries';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

// A refusal is the mutation's error, said under the button by ErrorNotice.
const SAID_UNDER_IT = () => undefined;

// Delete this triage, quiet, and asking first: only its owner's, and once it ended — while it
// runs, why it waits.
export const DeleteTriage = ({ triage }: { triage: TriageRunView }) => {
  const { t } = useTranslation('triage');
  const remove = useRemoveTriage();
  const mine = useIsMine()(triage.owner);
  const action = DELETE_ACTION[removalOf(triage, mine)];
  if (action === null) {
    return null;
  }
  // The toast follows the promise: the triage deleted leaves the list, and this detail with it.
  const confirm = () =>
    void remove
      .mutateAsync(triage.id)
      .then(() => toast.success(t('delete.deleted')), SAID_UNDER_IT);
  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmButton
        variant="link"
        size="sm"
        className="h-auto px-0 text-text-3"
        disabled={action.reason !== null}
        busy={remove.isPending}
        title={t('delete.title')}
        description={t('delete.description')}
        confirmLabel={t('delete.confirm')}
        destructive
        onConfirm={confirm}
      >
        {t('detail.delete')}
      </ConfirmButton>
      {action.reason && <p className="text-xs text-text-3">{t(action.reason)}</p>}
      <ErrorNotice error={remove.error} />
    </div>
  );
};
