import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { outsideLinkOf } from '@/lib/desktop/desktop';

// A password link on the hosted dashboard, outside Tillerly Desktop (D180): handed to the
// application, which opens its page — tillerly://password#<token>. No download until the installer.
export const PasswordHandOff = ({ token }: { token: string }) => {
  const { t } = useTranslation('passwords');
  return (
    <AuthSplit title={t('link.title')} description={t('link.handOff.description')}>
      <Button asChild className="w-full">
        <a href={outsideLinkOf('password', token)}>{t('link.handOff.open')}</a>
      </Button>
    </AuthSplit>
  );
};
