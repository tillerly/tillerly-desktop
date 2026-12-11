import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';

interface CodeStepLinksProps {
  onSendAgain: () => void;
  onAnotherEmail: () => void;
  sending: boolean;
}

// The two ways out of a code's step: a new code to the same email, or back to the first
// step for another — "Send a new code · Use another email", as the wireframes have them.
export const CodeStepLinks = ({ onSendAgain, onAnotherEmail, sending }: CodeStepLinksProps) => {
  const { t } = useTranslation('signIn');
  return (
    <p className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto p-0"
        disabled={sending}
        onClick={onSendAgain}
      >
        {t('code.sendAgain')}
      </Button>
      <span aria-hidden>·</span>
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto p-0"
        onClick={onAnotherEmail}
      >
        {t('code.anotherEmail')}
      </Button>
    </p>
  );
};
