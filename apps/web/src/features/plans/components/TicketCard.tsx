import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@tillerly/ui/atoms/card';
import { SwapFocus } from '@tillerly/ui/molecules/SwapFocus';
import { Section } from '@tillerly/ui/organisms/Section';
import { draftsEditable, positionOf, ticketFactsOf } from '../drafts';
import { TICKET_TYPE } from '../labels';
import { DeleteTicketButton } from './DeleteTicketButton';
import { DraftFormCard } from './DraftFormCard';
import { EditDraftButton } from './EditDraftButton';
import { MarkdownBox } from './MarkdownBox';
import { PublishError } from './PublishError';
import { StartTicketButton } from './StartTicketButton';
import { TicketForm } from './TicketForm';
import { TicketLinks } from './TicketLinks';
import { TicketPublication } from './TicketPublication';
import type { PlanDetailView, PlanTicketView } from '@tillerly/contracts/plans/plans.types';

// One ticket draft: its T<N>, type and publication, its facts and tracker summary, what the publisher
// recorded, its actions, and its description on demand; or its form, in its place, the focus moving
// into it and back to Edit (SwapFocus, D230).
export const TicketCard = ({ plan, ticket }: { plan: PlanDetailView; ticket: PlanTicketView }) => {
  const mine = useIsMine()(plan.owner);
  const [editing, setEditing] = useState(false);
  return (
    <SwapFocus
      swapped={editing}
      control={
        <TicketSummary plan={plan} ticket={ticket} mine={mine} onEdit={() => setEditing(true)} />
      }
      replacement={
        <DraftFormCard>
          <TicketForm plan={plan} ticket={ticket} onDone={() => setEditing(false)} />
        </DraftFormCard>
      }
    />
  );
};

interface TicketSummaryProps {
  plan: PlanDetailView;
  ticket: PlanTicketView;
  mine: boolean;
  onEdit: () => void;
}

// The draft as a card: what it says, and its actions.
const TicketSummary = ({ plan, ticket, mine, onEdit }: TicketSummaryProps) => {
  const { t } = useTranslation('plans');
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <span>{positionOf(ticket)}</span>
          <Badge variant="secondary">{t(TICKET_TYPE[ticket.type])}</Badge>
          <TicketPublication ticket={ticket} />
        </CardTitle>
        <CardDescription>{ticketFactsOf(plan, ticket)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="text-sm">{ticket.trackerSummary}</p>
        <PublishError error={ticket.publishError} />
        <div className="flex flex-wrap items-center gap-1">
          <EditDraftButton shown={draftsEditable(plan, mine)} onClick={onEdit} />
          <DeleteTicketButton plan={plan} ticket={ticket} />
          <TicketLinks ticket={ticket} />
          <StartTicketButton plan={plan} ticket={ticket} />
        </div>
        <Section title={t('tickets.description')}>
          <MarkdownBox text={ticket.description} />
        </Section>
      </CardContent>
    </Card>
  );
};
