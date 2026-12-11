import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';

// The last reading failed: why, as the harness or the API said it.
export const FailedReadingNotice = ({ message }: { message: string }) => {
  const { t } = useTranslation('harness');
  return <Notice title={t('usage.notRead')}>{message}</Notice>;
};
