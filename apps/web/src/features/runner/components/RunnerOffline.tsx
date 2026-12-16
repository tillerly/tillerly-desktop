import { useTranslation } from 'react-i18next';
import { useOpens } from '@/features/members';
import { relative } from '@tillerly/ui/lib/format/format';
import { Notice } from '@tillerly/ui/molecules/Notice';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

// An offline machine keeps the person's queued sessions waiting: in a browser, Tillerly Desktop on that
// machine starts it (D187), and gets it ready again by itself where the person runs Tillerly whole (D205).
// In the application, the state above says it. A machine just paired is connecting, not offline
// (runnerNoticeOf).
export const RunnerOffline = ({ runner }: { runner: RunnerView }) => {
  const { t } = useTranslation('runner');
  const opens = useOpens('pairMachines');
  return (
    <Notice
      level="warning"
      title={opens ? t('paired.offline', { name: runner.name }) : t('ready.again')}
    >
      <span>
        {t(opens ? 'paired.openDesktop' : 'ready.openDesktop')}{' '}
        {t('paired.seen', { seen: relative(runner.lastSeenAt) })}
      </span>
    </Notice>
  );
};
