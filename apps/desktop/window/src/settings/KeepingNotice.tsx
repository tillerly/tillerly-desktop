import { KeyRoundIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SignInKeeping } from '@desktop/app/sign-in/sign-in.types';
import { Alert, AlertDescription } from '@tillerly/ui/atoms/alert';

// Where Linux has no keyring (basic_text, D180): why the person signs in again at each start.
export const KeepingNotice = ({ keeping }: { keeping: SignInKeeping }) => {
  const { t } = useTranslation();
  if (keeping === 'keychain') {
    return null;
  }
  return (
    <Alert>
      <KeyRoundIcon />
      <AlertDescription>{t('window.keeping.memory')}</AlertDescription>
    </Alert>
  );
};
