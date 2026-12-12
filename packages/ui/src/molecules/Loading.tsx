import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { Spinner } from '@tillerly/ui/atoms/spinner';

// A read under way: a spinner and "Loading…", announced as a status.
export const Loading = () => {
  const { t } = useTranslation(UI_NAMESPACE);
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground"
    >
      <Spinner />
      {t('loading')}
    </div>
  );
};
