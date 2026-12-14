import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { planPath } from '@/lib/pages/paths/plans';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { ticketUrl } from '@/lib/external-links';
import { viewOf, type KindProps, type KindViews } from '@/lib/kind-views';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { builderStartOf, type BuilderStart } from '../builder-start';
import { builderTicketPath } from '@/lib/pages/paths/builder';
import { BLOCKED, blockedValuesOf, ticketFactsOf, type BlockedLink } from '../start-detail';
import type { StartedHandler } from '../use-start-form';
import { StartTicketForm } from './StartTicketForm';
import type {
  ProjectTicketView,
  SiteAccount,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface TicketProps {
  ticket: ProjectTicketView;
}

// Where a ticket that cannot start leads: its plan, Settings › Projects, or nowhere.
const PlanLink = ({ ticket }: TicketProps) => {
  const { t } = useTranslation('builder');
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={inShownTenant(planPath(ticket.plan?.id ?? ''))}>{t('start.blocked.openPlan')}</Link>
    </Button>
  );
};

const ProjectsLink = () => {
  const { t } = useTranslation('builder');
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={inShownTenant(PROJECTS_PATH)}>{t('panel.toProjects')}</Link>
    </Button>
  );
};

const BLOCKED_LINK: Record<BlockedLink, ComponentType<TicketProps>> = {
  plan: PlanLink,
  projects: ProjectsLink,
  none: () => null,
};

type BodyProps<K extends BuilderStart['kind']> = KindProps<
  BuilderStart,
  K,
  TicketProps & { onStarted: StartedHandler },
  'start'
>;

// A ticket chosen again resets the form: its key keys it.
const StartableBody = ({ ticket, onStarted }: BodyProps<'startable'>) => (
  <StartTicketForm key={ticket.key} ticket={ticket} onStarted={onStarted} />
);

const BlockedBody = ({ ticket, start }: BodyProps<'blocked'>) => {
  const { t } = useTranslation('builder');
  const { sentence, link } = BLOCKED[start.reason];
  const Action = BLOCKED_LINK[link];
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">{t(sentence, blockedValuesOf(ticket))}</p>
      <Action ticket={ticket} />
    </div>
  );
};

// Not listed: in the Builder since the list was read.
const InBuilderBody = ({ start }: BodyProps<'inBuilder'>) => {
  const { t } = useTranslation('builder');
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">{t('start.blocked.inBuilder')}</p>
      <Button asChild variant="outline" size="sm">
        <Link to={inShownTenant(builderTicketPath(start.id))}>
          {t('start.blocked.openInBuilder')}
        </Link>
      </Button>
    </div>
  );
};

const BODY: KindViews<BuilderStart, TicketProps & { onStarted: StartedHandler }, 'start'> = {
  startable: StartableBody,
  blocked: BlockedBody,
  inBuilder: InBuilderBody,
};

interface ChosenTicketProps extends TicketProps {
  accounts: readonly SiteAccount[];
  withSprints: boolean;
  onStarted: StartedHandler;
}

// The ticket chosen: its key, a link to its tracker, its type and sprint, its summary, then its Start
// or why it has none.
const ChosenTicket = ({ ticket, accounts, withSprints, onStarted }: ChosenTicketProps) => {
  const { t } = useTranslation('builder');
  const start = builderStartOf(ticket, accounts);
  const Body = viewOf(BODY, start);
  return (
    <div className="flex min-h-full flex-col gap-6 px-6 pt-6">
      <header className="flex flex-col gap-2">
        <p className="text-xs text-text-3">
          <ExternalLink
            className="font-mono"
            href={ticketUrl({ ticketUrlTemplate: ticket.site.ticketUrlTemplate, key: ticket.key })}
          >
            {ticket.key}
          </ExternalLink>
          {t('separator')}
          {ticketFactsOf(ticket, withSprints)}
        </p>
        <h2 className="text-lg font-semibold tracking-tight">{ticket.summary}</h2>
      </header>
      <Body ticket={ticket} start={start} onStarted={onStarted} />
    </div>
  );
};

interface StartTicketDetailProps extends Omit<ChosenTicketProps, 'ticket'> {
  // The key of the URL; none while no ticket is chosen.
  ticketKey: string | null;
  // The ticket of that key among those listed.
  ticket: ProjectTicketView | null;
}

// The detail pane of Start Workflow: the ticket chosen, else what to do, or that the ticket of the URL
// is not listed.
export const StartTicketDetail = ({
  ticketKey,
  ticket,
  accounts,
  withSprints,
  onStarted,
}: StartTicketDetailProps) => {
  const { t } = useTranslation('builder');
  if (ticketKey === null) {
    return (
      <div className="p-6">
        <EmptyState>{t('start.detail.none')}</EmptyState>
      </div>
    );
  }
  if (ticket === null) {
    return (
      <div className="p-6">
        <EmptyState>{t('start.detail.notListed', { key: ticketKey })}</EmptyState>
      </div>
    );
  }
  return (
    <ChosenTicket
      ticket={ticket}
      accounts={accounts}
      withSprints={withSprints}
      onStarted={onStarted}
    />
  );
};
