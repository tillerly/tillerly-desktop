import { useTranslation } from 'react-i18next';
import { useTicketUrlOf } from '@/features/workspace';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { epicTicketOf, headerEpicLabelOf } from '../plan-epic';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

// The epic of a plan in its header: its key on its tracker, or whether a new one is created at publish.
// It names the epic itself: the key is data, never parsed as the sentence's markup.
export const EpicMention = ({
  plan,
}: {
  plan: Pick<PlanSummaryView, 'epicKey' | 'createEpic' | 'repositories'>;
}) => {
  const { t } = useTranslation('plans');
  const ticketUrlOf = useTicketUrlOf();
  if (plan.epicKey === null) {
    return <>{t(headerEpicLabelOf(plan))}</>;
  }
  return <ExternalLink href={ticketUrlOf(epicTicketOf(plan))}>{plan.epicKey}</ExternalLink>;
};
