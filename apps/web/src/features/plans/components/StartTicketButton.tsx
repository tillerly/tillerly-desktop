import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsMine } from '@/features/members';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { ticketStartOf } from '../implementation';
import { useImplementTicket } from '@/features/tickets';
import type { PlanDetailView, PlanTicketView } from '@tillerly/contracts/plans/plans.types';

// Starts a published ticket on a resolver now, whatever its blockers; again, when its session did
// not claim it. The card owns the write: only its own button spins, and a refusal is said under it.
export const StartTicketButton = ({
  plan,
  ticket,
}: {
  plan: Pick<PlanDetailView, 'id' | 'owner'>;
  ticket: PlanTicketView;
}) => {
  const { t } = useTranslation('plans');
  const implement = useImplementTicket();
  const start = ticketStartOf(ticket, useIsMine()(plan.owner));
  if (start === null) {
    return null;
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <BusyButton
        size="xs"
        variant="outline"
        busy={implement.isPending}
        onClick={() =>
          implement.mutate(
            { planId: plan.id, ticketId: ticket.id },
            { onSuccess: () => toast.success(t('tickets.start.queued', { key: start.key })) },
          )
        }
      >
        {t(start.label)}
      </BusyButton>
      <ErrorNotice error={implement.error} />
    </div>
  );
};
