import type { RunnerView } from '@tillerly/contracts/runners/runners.types';
import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';

interface PairButtonProps {
  // The Runner paired now, which pairing this one revokes: asked first.
  replaces: RunnerView | null;
  disabled: boolean;
  busy: boolean;
  onPair: () => void;
}

// Pair with this code: at once when the member has none, after a dialog naming the one it revokes and the
// sessions that stop when they have one.
export const PairButton = ({ replaces, disabled, busy, onPair }: PairButtonProps) => {
  const { t } = useTranslation('runner');
  if (replaces === null) {
    return (
      <BusyButton disabled={disabled} busy={busy} onClick={onPair}>
        {t('pairing.pair')}
      </BusyButton>
    );
  }
  return (
    <ConfirmButton
      disabled={disabled}
      busy={busy}
      title={t('confirm.anotherTitle')}
      description={`${t('confirm.anotherDescription', { name: replaces.name })} ${t('confirm.stops', { count: replaces.runningSessions })}`}
      confirmLabel={t('confirm.another')}
      onConfirm={onPair}
    >
      {t('pairing.pair')}
    </ConfirmButton>
  );
};
