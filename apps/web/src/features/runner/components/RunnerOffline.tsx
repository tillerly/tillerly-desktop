import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { useOpens } from '@/features/members';
import { clientOf } from '@/lib/desktop/desktop';
import type { HelpByClient } from '../pairing';
import { MachineHelp } from './MachineHelp';
import { ThisMachineButton } from './ThisMachineButton';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

// In a browser (D187): Tillerly Desktop on that machine starts its Runner.
const StartFromDesktop = () => {
  const { t } = useTranslation('runner');
  return <span>{t('paired.openDesktop')}</span>;
};

// In Tillerly Desktop (D180): This machine starts it.
const StartFromThisMachine = () => {
  const { t } = useTranslation('runner');
  return (
    <div className="flex flex-col gap-2">
      <span>{t('desktop.startFromHere')}</span>
      <ThisMachineButton />
    </div>
  );
};

const START_HELP: HelpByClient = {
  browser: StartFromDesktop,
  desktop: StartFromThisMachine,
};

// An offline Runner keeps the member's queued sessions waiting: the page says where to start it — in a
// browser, Tillerly Desktop on that machine (D187); in the application, This machine (D180). On the person's own machine there is nothing to start: Tillerly gets it
// ready again by itself (D205). A Runner just paired is connecting, not offline (runnerNoticeOf).
export const RunnerOffline = ({ runner }: { runner: RunnerView }) => {
  const { t } = useTranslation('runner');
  const opens = useOpens('pairMachines');
  if (!opens) {
    return (
      <Notice level="warning" title={t('ready.again')}>
        <MachineHelp />
      </Notice>
    );
  }
  const Help = START_HELP[clientOf()];
  return (
    <Notice level="warning" title={t('paired.offline', { name: runner.name })}>
      <Help />
    </Notice>
  );
};
