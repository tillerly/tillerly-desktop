import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { Notice } from '@tillerly/ui/molecules/Notice';

// At the top of a colleague's plan: whose it is, and that it is read here, not changed.
export const ColleaguePlanNotice = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  if (mine) {
    return null;
  }
  return (
    <Notice level="info" title={t('owner.notice.title', { name: plan.owner.name })}>
      {t('owner.notice.description')}
    </Notice>
  );
};
