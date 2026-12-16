import { useTranslation } from 'react-i18next';
import { date, relative } from '@tillerly/ui/lib/format/format';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Fact } from '@tillerly/ui/molecules/Fact';
import { FactList } from '@tillerly/ui/molecules/FactList';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { PRESENCE_LABEL } from '../labels';
import { PRESENCE_GLYPH, presenceOf } from '@/features/my-runner';
import { useRevokeRunner } from '../queries';
import { PauseSessions } from './PauseSessions';
import { RunnerNotice } from './RunnerNotice';
import { SlotFacts } from './SlotFacts';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

// The member's Runner: its machine with the glyph of its presence, when it was paired and last
// seen, its resolvers busy, its sessions queued and its version (shown, never decided by, D117);
// Pause and Resume of its sessions (D204); Revoke asks first, saying the sessions it stops. Under it, what the page warns of.
export const RunnerStatus = ({ runner }: { runner: RunnerView }) => {
  const { t } = useTranslation('runner');
  const revoke = useRevokeRunner();
  const presence = presenceOf(runner);
  return (
    <div className="flex flex-col gap-4 border-b pb-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <StatusGlyph state={PRESENCE_GLYPH[presence]} />
            <span className="break-all">{runner.name}</span>
          </h2>
          <p className="text-sm text-text-2">
            {t('status.line', {
              presence: t(PRESENCE_LABEL[presence]),
              paired: date(runner.pairedAt),
              seen: relative(runner.lastSeenAt),
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <FactList>
            <SlotFacts />
            <Fact label={t('status.version')} value={runner.version ?? t('status.noVersion')} />
          </FactList>
          <PauseSessions />
          <ConfirmButton
            variant="outline"
            destructive
            busy={revoke.isPending}
            title={t('confirm.revokeTitle', { name: runner.name })}
            description={t('confirm.stops', { count: runner.runningSessions })}
            confirmLabel={t('confirm.revoke')}
            onConfirm={() => revoke.mutate(undefined)}
          >
            {t('status.revoke')}
          </ConfirmButton>
        </div>
      </div>
      <ErrorNotice error={revoke.error} />
      <RunnerNotice runner={runner} />
    </div>
  );
};
