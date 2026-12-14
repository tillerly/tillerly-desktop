import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { planPath } from '@/lib/pages/paths/plans';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// On a planned ticket's page (D80): its T<N>, and its plan as a link to the plan's page. The plan's
// title is the link's own text, never a value of the sentence, which Trans would read as markup.
export const PlannedTicketPage = ({ ticket }: { ticket: BuilderTicketView }) => {
  const { t } = useTranslation('builder');
  if (ticket.planTicket === null) {
    return null;
  }
  return (
    <span>
      <Trans
        t={t}
        i18nKey="planned.page"
        values={{ position: ticket.planTicket.position }}
        components={{
          plan: (
            <Link to={inShownTenant(planPath(ticket.planTicket.planId))} className={linkClassName}>
              {ticket.planTicket.planTitle}
            </Link>
          ),
        }}
      />
    </span>
  );
};
