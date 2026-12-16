import { ChevronDownIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { SessionsMenu, useMyRunner } from '@/features/my-runner';

// Pause, Resume and Stop now on Settings › This machine (D204), where the sidebar collapsed leads: the same
// menu as the sidebar's, its button saying whether the person's sessions are paused.
export const PauseSessions = () => {
  const { t } = useTranslation('pause');
  const mine = useMyRunner().data;
  if (mine === undefined) {
    return null;
  }
  return (
    <SessionsMenu mine={mine}>
      <Button variant="outline">
        {t(mine.paused ? 'paused' : 'running')}
        <ChevronDownIcon data-icon="inline-end" />
      </Button>
    </SessionsMenu>
  );
};
