import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@tillerly/ui/atoms/card';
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
// recorded, its actions, and its description on demand; or its form, in its place.
export const TicketCard = ({ plan, ticket }: { plan: PlanDetailView; ticket: PlanTicketView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <DraftFormCard>
        <TicketForm plan={plan} ticket={ticket} onDone={() => setEditing(false)} />
      </DraftFormCard>
    );
  }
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
          <EditDraftButton shown={draftsEditable(plan, mine)} onClick={() => setEditing(true)} />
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
