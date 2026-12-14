import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { bodyOf } from '../human-action-ask';
import { useResumeTicket } from '@/features/tickets';
import { FixIt } from '@/features/runs';
import { LinkedMessage } from './LinkedMessage';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// A refusal is the mutation's error, said beside the button by ErrorNotice.
const SAID_BESIDE_IT = () => undefined;

// Resume, once fixed: the tracked ticket the session held starts again; none when it held none.
const ResumeTicket = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const resume = useResumeTicket();
  const ticketId = action.stop?.ticketId ?? null;
  if (ticketId === null) {
    return null;
  }
  const start = () =>
    void resume
      .mutateAsync(ticketId)
      .then(
        () => toast.success(t('stop.resumed', { key: action.ticketKey ?? action.projectName })),
        SAID_BESIDE_IT,
      );
  return (
    <div className="flex flex-col items-start gap-1">
      <BusyButton size="sm" variant="outline" busy={resume.isPending} onClick={start}>
        {t('stop.resume')}
      </BusyButton>
      <ErrorNotice error={resume.error} />
    </div>
  );
};

// A session that failed (D159): why, in its Runner's words, where it is fixed, and Resume.
export const StopFailure = ({ action }: { action: HumanActionView }) => (
  <div className="flex flex-col gap-3">
    <LinkedMessage message={bodyOf(action)} />
    <div className="flex flex-wrap items-start gap-2">
      <FixIt page={action.stop?.fixPage ?? null} />
      <ResumeTicket action={action} />
    </div>
  </div>
);
