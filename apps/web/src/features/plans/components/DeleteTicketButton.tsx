import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { ticketDeletable } from '../drafts';
import { useDeleteTicketDraft } from '../queries';
import type { PlanDetailView, PlanTicketView } from '@tillerly/contracts/plans/plans.types';

// Deleting a ticket draft asks first and says what moves. Only for a draft not published, while the
// plan is not publishing. The card owns the write: a refusal is said under its button.
export const DeleteTicketButton = ({
  plan,
  ticket,
}: {
  plan: PlanDetailView;
  ticket: PlanTicketView;
}) => {
  const { t } = useTranslation('plans');
  const remove = useDeleteTicketDraft();
  const mine = useIsMine()(plan.owner);
  if (!ticketDeletable(plan, ticket, mine)) {
    return null;
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <ConfirmButton
        size="xs"
        variant="ghost"
        busy={remove.isPending}
        title={t('tickets.deleteTitle', { position: ticket.position })}
        description={t('tickets.deleteDescription')}
        confirmLabel={t('drafts.confirmDelete')}
        destructive
        onConfirm={() => remove.mutate({ planId: plan.id, id: ticket.id })}
      >
        {t('drafts.delete')}
      </ConfirmButton>
      <ErrorNotice error={remove.error} />
    </div>
  );
};
