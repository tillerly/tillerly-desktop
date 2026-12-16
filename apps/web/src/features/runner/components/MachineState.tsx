import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { MachineActions } from '@/features/machine';
import { useMyActiveRuns } from '@/features/runs';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { headFactsOf, headOf, namedOf } from '../head';
import { useRevokeRunner } from '../queries';
import { PauseSessions } from './PauseSessions';
import { RevokeRunner } from './RevokeRunner';

interface MachineStateProps {
  mine: MyRunnerView;
  // What the application tells of the machine; none in a browser.
  machine: DesktopMachine | null;
}

// Why the machine can't run sessions, under its state; nothing while it can (D205).
const WhyLine = ({ why }: Pick<DesktopMachine, 'why'>) => {
  const { t } = useTranslation('machine');
  if (why === null) {
    return null;
  }
  return (
    <p className="text-sm">{t(`why.${why.kind}`, { reason: why.reason ?? t('why.unanswered') })}</p>
  );
};

// The machine's name and version: the application's, else what the API knows.
const NameLine = ({ mine, machine }: MachineStateProps) => {
  const { t } = useTranslation('runner');
  const { name, version } = namedOf(mine, machine);
  return (
    <p className="text-sm break-all text-text-2">
      {version === null ? name : t('head.named', { name, version })}
    </p>
  );
};

// The head of Settings › This machine (D206): whether the machine is ready, and the sessions it runs; its
// name; Pause, what the application offers of it, and Revoke where the person may pair machines.
export const MachineState = ({ mine, machine }: MachineStateProps) => {
  const { t } = useTranslation('runner');
  const runs = useMyActiveRuns();
  const revoke = useRevokeRunner();
  const head = headOf(headFactsOf(mine, machine, runs.data));
  return (
    <div className="flex flex-col gap-4 border-b pb-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1">
          {/* Announced as it changes: the person waits for it. Around the heading: a region inside it
              takes the heading's name away. */}
          <div role="status">
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <StatusGlyph state={head.glyph} />
              {t(head.key, { count: head.count })}
            </h2>
          </div>
          <WhyLine why={machine?.why ?? null} />
          <NameLine mine={mine} machine={machine} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {machine && <MachineActions machine={machine} />}
          <PauseSessions />
          {mine.runner && (
            <RevokeRunner
              runner={mine.runner}
              busy={revoke.isPending}
              onRevoke={() => revoke.mutate(undefined)}
            />
          )}
        </div>
      </div>
      <ErrorNotice error={revoke.error} />
    </div>
  );
};
