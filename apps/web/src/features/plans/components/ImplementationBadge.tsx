import { useTranslation } from 'react-i18next';
import { StatusBadge } from '@tillerly/ui/molecules/StatusBadge';
import { implementationBadgeOf } from '../implementation';
import type { ImplementationSnapshot } from '@tillerly/contracts/plans/plans.types';

// Where a planned ticket is: before a resolver claims it, the plan's words; after, the ticket's.
export const ImplementationBadge = ({ state, waitingFor }: ImplementationSnapshot) => {
  const { t } = useTranslation(['plans', 'delivery']);
  const badge = implementationBadgeOf({ state, waitingFor });
  return (
    <StatusBadge tone={badge.tone} live={badge.live}>
      {t(badge.label, badge.values)}
    </StatusBadge>
  );
};
