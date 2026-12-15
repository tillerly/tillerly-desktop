import { CircleAlertIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AppPhase } from '@desktop/app/runner-app.types';
import { Alert, AlertDescription } from '@tillerly/ui/atoms/alert';

// A machine revoked on the dashboard: it says so above the pairing.
export const RevokedNotice = ({ phase }: { phase: AppPhase }) => {
  const { t } = useTranslation();
  if (phase !== 'revoked') {
    return null;
  }
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertDescription>{t('window.pairing.revoked')}</AlertDescription>
    </Alert>
  );
};
