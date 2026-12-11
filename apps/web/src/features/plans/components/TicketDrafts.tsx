import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { showsNoTicketYet, ticketsAddable } from '../drafts';
import { DraftAdder } from './DraftAdder';
import { TicketCard } from './TicketCard';
import { TicketForm } from './TicketForm';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

const NoTicketYet = ({ shown }: { shown: boolean }) => {
  const { t } = useTranslation('plans');
  if (!shown) {
    return null;
  }
  return <EmptyState>{t('tickets.empty')}</EmptyState>;
};

// The Tickets tab: one card per ticket draft in T<N> order, and the form of a new one.
export const TicketDrafts = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <NoTicketYet shown={showsNoTicketYet(plan, adding)} />
      {plan.ticketDrafts.map((ticket) => (
        <TicketCard key={ticket.id} plan={plan} ticket={ticket} />
      ))}
      <DraftAdder
        label={t('tickets.add')}
        adding={adding}
        shown={ticketsAddable(plan, mine)}
        onAdd={() => setAdding(true)}
      >
        <TicketForm plan={plan} onDone={() => setAdding(false)} />
      </DraftAdder>
    </div>
  );
};
