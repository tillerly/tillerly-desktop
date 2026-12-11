import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useSignOutToSignIn } from '../use-sign-out';

// The way out for a person the frame has nothing for (of no organization yet): signing out, then the
// sign-in page.
export const SignOutButton = () => {
  const { t } = useTranslation('signIn');
  const { signOut, isPending, error } = useSignOutToSignIn();
  return (
    <>
      <BusyButton className="w-full" variant="outline" busy={isPending} onClick={signOut}>
        {t('signOut')}
      </BusyButton>
      <ErrorNotice error={error} />
    </>
  );
};
