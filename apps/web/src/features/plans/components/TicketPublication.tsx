import { useTicketUrlOf } from '@/features/workspace';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { CHANGED_BADGE, DRAFT_BADGE } from '../labels';
import { isChangedTicket } from '../publishing';
import { ImplementationBadge } from './ImplementationBadge';
import { LabelBadge } from './LabelBadge';
import type { PlanTicketView } from '@tillerly/contracts/plans/plans.types';

const ChangedBadge = ({ shown }: { shown: boolean }) => {
  if (!shown) {
    return null;
  }
  return <LabelBadge badge={CHANGED_BADGE} />;
};

// Beside a ticket's T<N>: its key on its tracker, where its implementation is and whether it changed since it
// was published; or that it is a draft.
export const TicketPublication = ({ ticket }: { ticket: PlanTicketView }) => {
  const ticketUrlOf = useTicketUrlOf();
  if (ticket.ticketKey === null) {
    return <LabelBadge badge={DRAFT_BADGE} />;
  }
  return (
    <>
      <ExternalLink
        href={ticketUrlOf({ projectId: ticket.projectId, key: ticket.ticketKey })}
        className="text-xs"
      >
        {ticket.ticketKey}
      </ExternalLink>
      <ImplementationBadge
        state={ticket.implementation.state}
        waitingFor={ticket.implementation.waitingFor}
      />
      <ChangedBadge shown={isChangedTicket(ticket)} />
    </>
  );
};
