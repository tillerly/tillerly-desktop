import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCopyText } from '@/lib/clipboard/use-copy-text';
import { tryAgainStart } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';

// The actions of a start that did not end ready (a failed start, a refused sign-in): Try again, the primary one —
// the application knows what it tries again —, and Copy the details, the details given; a copy that
// failed said beside them.
export const StartActions = ({ details }: { details: string }) => {
  const { t } = useTranslation('desktopStart');
  const copy = useCopyText();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={tryAgainStart}>{t('failed.tryAgain')}</Button>
        <BusyButton
          variant="ghost"
          busy={copy.isPending}
          onClick={() =>
            copy.mutate(details, { onSuccess: () => toast.success(t('failed.copied')) })
          }
        >
          {t('failed.copyDetails')}
        </BusyButton>
      </div>
      <ErrorNotice error={copy.error} />
    </div>
  );
};
