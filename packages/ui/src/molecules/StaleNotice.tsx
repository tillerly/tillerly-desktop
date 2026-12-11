import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';

// A refresh failed while the page still shows what it read before: keep the data, say it once.
export const StaleNotice = ({ error }: { error: unknown }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  if (!error) {
    return null;
  }
  return (
    <p role="status" className="text-xs text-muted-foreground">
      {t('stale')}
    </p>
  );
};
