import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { RUN_STOP, RUN_STOP_CONFIRM } from '../labels';
import { useCancelRun } from '../queries';
import { isStoppable } from '../run-status';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// Stops a running session or cancels a queued one, while it is still active, for its owner; it asks
// first, and its refusal is said beside it.
export const StopRunButton = ({ run }: { run: Pick<RunView, 'id' | 'status' | 'owner'> }) => {
  const { t } = useTranslation('runs');
  const cancel = useCancelRun();
  const mine = useIsMine()(run.owner);
  if (!isStoppable(run.status, mine)) {
    return null;
  }
  const confirm = RUN_STOP_CONFIRM[run.status];
  return (
    <>
      <ConfirmButton
        variant="outline"
        size="sm"
        busy={cancel.isPending}
        title={t(confirm.title)}
        description={t(confirm.description)}
        confirmLabel={t(confirm.confirm)}
        dismissLabel={t('actions.keep')}
        destructive
        onConfirm={() => cancel.mutate(run.id)}
      >
        {t(RUN_STOP[run.status])}
      </ConfirmButton>
      <ErrorNotice error={cancel.error} />
    </>
  );
};
