import type { PlanTicketView } from '@tillerly/contracts/plans/plans.types';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { runPath } from '@/lib/pages/paths/runs';
import { ExternalLink, linkClassName } from '@tillerly/ui/molecules/Link';
import { cn } from '@tillerly/ui/lib/utils';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const SessionLink = ({ runId }: { runId: string | null }) => {
  const { t } = useTranslation('plans');
  if (runId === null) {
    return null;
  }
  return (
    <Link to={inShownTenant(runPath(runId))} className={cn(linkClassName, 'px-2 text-xs')}>
      {t('tickets.implementationSession')}
    </Link>
  );
};

const PullRequestLink = ({ id, url }: { id: number | null; url: string | null }) => {
  const { t } = useTranslation('plans');
  if (id === null) {
    return null;
  }
  return (
    <ExternalLink href={url} className="px-2 text-xs">
      {t('tickets.pullRequest', { id })}
    </ExternalLink>
  );
};

// Where a ticket's implementation is: its newest session, the pull request of its resolver.
export const TicketLinks = ({ ticket }: { ticket: PlanTicketView }) => (
  <>
    <SessionLink runId={ticket.implementation.runId} />
    <PullRequestLink
      id={ticket.implementation.pullRequestId}
      url={ticket.implementation.pullRequestUrl}
    />
  </>
);
