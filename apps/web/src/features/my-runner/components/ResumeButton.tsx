import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { errorSentence } from '@/lib/http/error-sentence';
import { CHOICE_LABEL } from '../pause';
import { useChooseSessions } from '../queries';

// Resume, beside what waits for it (D204): the alert of the sessions the person's pause holds.
export const ResumeButton = () => {
  const { t } = useTranslation('pause');
  const write = useChooseSessions();
  return (
    <BusyButton
      size="sm"
      variant="outline"
      busy={write.isPending}
      onClick={() =>
        write.mutate(
          { sessions: 'start' },
          { onError: (error) => toast.error(errorSentence(error)) },
        )
      }
    >
      {t(CHOICE_LABEL.start)}
    </BusyButton>
  );
};
