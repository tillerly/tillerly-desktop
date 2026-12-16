import { useTranslation } from 'react-i18next';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { useOpens } from '@/features/members';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

interface RevokeRunnerProps {
  runner: RunnerView;
  busy: boolean;
  onRevoke: () => void;
}

// Revoke the member's Runner, asked first, saying the sessions it stops. With `online` only (D205): on
// the person's own machine there is nobody to revoke, and Tillerly would pair it again at once.
export const RevokeRunner = ({ runner, busy, onRevoke }: RevokeRunnerProps) => {
  const { t } = useTranslation('runner');
  const opens = useOpens('pairMachines');
  if (!opens) {
    return null;
  }
  return (
    <ConfirmButton
      variant="outline"
      destructive
      busy={busy}
      title={t('confirm.revokeTitle', { name: runner.name })}
      description={t('confirm.stops', { count: runner.runningSessions })}
      confirmLabel={t('confirm.revoke')}
      onConfirm={onRevoke}
    >
      {t('status.revoke')}
    </ConfirmButton>
  );
};
