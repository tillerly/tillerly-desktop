import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import { ChevronDownIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  SessionsButton,
  type SessionsControl,
  sessionsControlOf,
  SessionsMenu,
  useMyRunner,
} from '@/features/my-runner';

// The choices in a menu, as the sidebar's (D204), its button saying whether the sessions are paused.
const PauseMenu = ({ mine }: { mine: MyRunnerView }) => {
  const { t } = useTranslation('pause');
  return (
    <SessionsMenu mine={mine}>
      <Button variant="outline">
        {t(mine.paused ? 'paused' : 'running')}
        <ChevronDownIcon data-icon="inline-end" />
      </Button>
    </SessionsMenu>
  );
};

const CONTROLS: Record<SessionsControl, ComponentType<{ mine: MyRunnerView }>> = {
  menu: PauseMenu,
  button: SessionsButton,
};

// Pause, Resume and Stop now on Settings › This machine (D204), where the sidebar collapsed leads: the
// sidebar's menu while there are several choices, a plain button for the one — never a menu of one item.
export const PauseSessions = () => {
  const mine = useMyRunner().data;
  if (mine === undefined) {
    return null;
  }
  const Control = CONTROLS[sessionsControlOf(mine)];
  return <Control mine={mine} />;
};
