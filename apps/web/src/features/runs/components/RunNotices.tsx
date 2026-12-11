import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { RUN_ENDED } from '../labels';
import { waitingReasonOf } from '../run-status';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';

// A queued session that cannot start: the blocked reason says what the member must fix.
const WaitingNotice = ({ reason }: { reason: string | null }) => {
  const { t } = useTranslation('runs');
  if (!reason) {
    return null;
  }
  return <Notice title={t('status.waiting')}>{reason}</Notice>;
};

// A session that ended with an error, cancelled or failed: the error is the API's.
const EndedNotice = ({ run }: { run: Pick<RunDetailView, 'status' | 'error'> }) => {
  const { t } = useTranslation('runs');
  if (!run.error) {
    return null;
  }
  return (
    <Notice level="error" title={t(RUN_ENDED[run.status])}>
      {run.error}
    </Notice>
  );
};

// A triage deleted from the Triage page: its log is gone, its cost stays.
const RemovedNotice = ({ removedAt }: { removedAt: string | null }) => {
  const { t } = useTranslation('runs');
  if (!removedAt) {
    return null;
  }
  return (
    <Notice level="info" title={t('notices.removed')}>
      {t('notices.removedHelp')}
    </Notice>
  );
};

// What a session's page says first: why it waits, or how it ended, and that its log was deleted.
export const RunNotices = ({ run }: { run: RunDetailView }) => (
  <>
    <WaitingNotice reason={waitingReasonOf(run)} />
    <EndedNotice run={run} />
    <RemovedNotice removedAt={run.removedAt} />
  </>
);
