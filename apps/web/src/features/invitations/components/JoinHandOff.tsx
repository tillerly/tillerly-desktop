import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { outsideLinkOf } from '@/lib/desktop/desktop';
import { handOffTitleOf } from '../invitation-into';
import { useInvitationOffer } from '../queries';

// An invitation's link on the hosted dashboard, outside Tillerly Desktop (D180): handed to the
// application, which opens its page — tillerly://join#<token>, the token kept in the fragment. A link
// opens a page, never acts: nothing is accepted here, and nothing is downloaded.
export const JoinHandOff = ({ token }: { token: string }) => {
  const { t } = useTranslation('invitations');
  const offer = useInvitationOffer(token);
  return (
    <AuthSplit title={handOffTitleOf(offer.data)} description={t('join.handOff.description')}>
      <Button asChild className="w-full">
        <a href={outsideLinkOf('join', token)}>{t('join.handOff.open')}</a>
      </Button>
    </AuthSplit>
  );
};
