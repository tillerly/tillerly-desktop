import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { canRefresh } from '../plan-usage';
import type { HarnessUsageView } from '@tillerly/contracts/harnesses/harnesses.types';

interface RefreshUsageButtonProps {
  // The reading on screen; none while the first one is read.
  reading: HarnessUsageView | undefined;
  busy: boolean;
  // The member's Runner cannot be asked.
  disabled: boolean;
  onRefresh: () => void;
}

// Reads the plan usage again now, when the reading on screen is one that can change.
export const RefreshUsageButton = ({
  reading,
  busy,
  disabled,
  onRefresh,
}: RefreshUsageButtonProps) => {
  const { t } = useTranslation('harness');
  if (!canRefresh(reading)) {
    return null;
  }
  return (
    <BusyButton variant="outline" size="xs" busy={busy} disabled={disabled} onClick={onRefresh}>
      {t('usage.refresh')}
    </BusyButton>
  );
};
