import type {
  BuilderStep,
  BuilderStepView,
  BuilderTicketDetailView,
} from '@tillerly/contracts/builder/builder.types';
import { ArrowRightIcon, PanelRightIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { useIsMine } from '@/features/members';
import { runPath } from '@/lib/pages/paths/runs';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { cn } from '@tillerly/ui/lib/utils';
import { Button } from '@tillerly/ui/atoms/button';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { ActivityStream } from './components/ActivityStream';
import { PlannedTicketPage } from './components/PlannedTicketPage';
import { StepRail } from './components/StepRail';
import { WaitingActionButton } from './components/StepActionButton';
import { TicketAskCard } from './components/TicketAskCard';
import { TicketDetail } from './components/TicketDetail';
import { TicketHeader } from './components/TicketHeader';
import { useBuilderTicket } from './queries';
import { STEP_PARAM, streamStepOf, withStep } from './ticket-stream';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Whose a colleague's ticket is, and that only they act on its Steps; nothing on the viewer's own.
const ColleagueTicket = ({ ticket }: { ticket: BuilderTicketDetailView }) => {
  const { t } = useTranslation('builder');
  const mine = useIsMine()(ticket.owner);
  if (mine) {
    return null;
  }
  return <span>{t('owner.page', { name: ticket.owner.name })}</span>;
};

// The whole log of the Step's session, on the run's page.
const OpenRun = ({ step }: { step: BuilderStepView | null }) => {
  const { t } = useTranslation('builder');
  const runId = step?.detail.runId;
  if (runId === undefined) {
    return null;
  }
  return (
    <Link
      to={inShownTenant(runPath(runId))}
      className={cn(linkClassName, 'ml-auto inline-flex items-center gap-1 text-sm')}
    >
      {t('stream.run')}
      <ArrowRightIcon className="size-3.5" />
    </Link>
  );
};

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('builder');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('ticket.details')}
    </Button>
  );
};

interface TicketMainProps {
  ticket: BuilderTicketDetailView;
  step: BuilderStepView | null;
  onSelect: (step: BuilderStep) => void;
  details: ReactNode;
}

// The main pane: the header, the rail of the Steps, the stream of the Step chosen, and at its foot
// what the ticket asks of the member — or, while nothing asks, its pull request's action.
const TicketMain = ({ ticket, step, onSelect, details }: TicketMainProps) => (
  <div className="flex h-full min-h-0 flex-col">
    <TicketHeader ticket={ticket} details={details} />
    <div className="flex shrink-0 flex-col gap-2 border-b px-6 py-3">
      <div className="flex flex-wrap gap-x-4 text-xs text-text-2 empty:hidden">
        <PlannedTicketPage ticket={ticket} />
        <ColleagueTicket ticket={ticket} />
      </div>
      <StepRail ticket={ticket} selected={step?.step ?? null} onSelect={onSelect} />
    </div>
    <div className="min-h-0 flex-1">
      <ActivityStream ticket={ticket} step={step} />
    </div>
    <div className="flex shrink-0 flex-col gap-3 px-6 pb-4 empty:hidden">
      <TicketAskCard ticket={ticket} />
      <div className="flex flex-wrap items-center gap-3 empty:hidden">
        <WaitingActionButton ticket={ticket} />
        <OpenRun step={step} />
      </div>
    </div>
  </div>
);

// The sizes the member gave the panes of a Builder ticket's page, kept in the browser (D143).
const PANES_ID = 'builder-ticket';

// A Builder ticket's page in its panes: beside each other from 1,100 px, the detail a sheet under it.
const TicketScreen = ({ ticket }: { ticket: BuilderTicketDetailView }) => {
  const { t } = useTranslation('builder');
  const [params, setParams] = useSearchParams();
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const step = streamStepOf(ticket, params.get(STEP_PARAM));
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('ticket.detailsTitle', { key: ticket.key })}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={<TicketDetail ticket={ticket} step={step} />}
      main={
        <TicketMain
          ticket={ticket}
          step={step}
          onSelect={(next) => setParams(withStep(params, next), { replace: true })}
          details={wide ? null : <DetailsButton onOpen={() => setDetailsOpen(true)} />}
        />
      }
    />
  );
};

// A Builder ticket's page (/builder/:id): where it is in its flow, what its sessions did, and
// what it asks of the member now; its checks and its session beside it. The title is the
// ticket's: the page waits for it.
export const BuilderTicketPage = ({ id }: { id: string }) => {
  const ticket = useBuilderTicket(id);
  return <PanesAsync query={ticket}>{(data) => <TicketScreen ticket={data} />}</PanesAsync>;
};
