import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { errorSentence } from '@/lib/http/error-sentence';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';

// Who is asking could not be read (GET /api/me): the panel cannot tell a super admin from anyone else,
// so no page is shown — what failed, and a way to read it again, on the two halves of Sign in.
// The shell also reads it again on its own cadence.
export const MeNotReadPage = ({ error, onRetry }: { error: Error | null; onRetry: () => void }) => {
  const { t } = useTranslation('members');
  return (
    <AuthSplit title={t('gate.notReadTitle')} description={errorSentence(error)}>
      <Button className="w-full" variant="outline" onClick={onRetry}>
        {t('gate.retry')}
      </Button>
    </AuthSplit>
  );
};
