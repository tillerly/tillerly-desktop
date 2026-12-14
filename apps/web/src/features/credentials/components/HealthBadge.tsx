import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '@tillerly/ui/molecules/StatusBadge';
import { HEALTH } from '../labels';

interface HealthBadgeProps {
  status: HealthStatus;
  // What ok means where the badge stands: "Works" for a credential, "Ready" for a harness.
  okLabel?: string;
}

// The outcome of the last check of a connector, a credential or a harness.
export const HealthBadge = ({ status, okLabel }: HealthBadgeProps) => {
  const { t } = useTranslation('credentials');
  const { tone, label } = HEALTH[status];
  return (
    <StatusBadge tone={tone}>
      {status === 'ok' && okLabel !== undefined ? okLabel : t(label)}
    </StatusBadge>
  );
};
