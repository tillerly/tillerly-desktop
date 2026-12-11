import { useTranslation } from 'react-i18next';

// The usage not read yet: the member's Runner reads it when it connects, and every 5 minutes.
export const UnreadNote = () => {
  const { t } = useTranslation('harness');
  return <p className="text-sm text-muted-foreground">{t('usage.unread')}</p>;
};
