import { ArrowRightIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { ALERT_GLYPH, alertKeyOf, leadsElsewhere } from '../alert-rules';
import type { Alert, AlertAction } from '@tillerly/contracts/overview/overview.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The way to the page where an alert is fixed; none on that page itself.
const FixItLink = ({ link }: { link: string }) => {
  const { t } = useTranslation('overview');
  const { pathname } = useLocation();
  if (!leadsElsewhere(link, pathname)) {
    return null;
  }
  return (
    <Link
      to={inShownTenant(link)}
      className={cn(linkClassName, 'inline-flex shrink-0 items-center gap-1')}
    >
      {t('alerts.fixIt')}
      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
    </Link>
  );
};

// What an alert's row does itself, by its action (D204), given by the frame: the button is of the
// feature the action belongs to.
export type AlertActions = Readonly<Record<AlertAction, ComponentType>>;

const AlertFix = ({ alert, actions }: { alert: Alert; actions: AlertActions }) => {
  if (alert.action === null) {
    return <FixItLink link={alert.link} />;
  }
  const Action = actions[alert.action];
  return <Action />;
};

interface AlertListProps {
  alerts: readonly Alert[];
  actions: AlertActions;
}

// What the member must do for the agents to keep running, each a row across the page with the page
// where to do it (D138): its glyph, its title in bold, the API's message, and **Fix it →**, or what
// the row does itself. The title
// and the message are the API's: it names what is wrong and where. With none, nothing: not even the
// space of an empty list.
export const AlertList = ({ alerts, actions }: AlertListProps) => {
  if (alerts.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col">
      {alerts.map((alert) => (
        <div
          key={alertKeyOf(alert)}
          role="alert"
          className="flex items-center gap-3 border-b px-6 py-2.5 text-sm"
        >
          <StatusGlyph state={ALERT_GLYPH[alert.level]} />
          <p className="min-w-0 flex-1">
            <span className="font-semibold">{alert.title}</span>{' '}
            <span className="text-text-2">{alert.message}</span>
          </p>
          <AlertFix alert={alert} actions={actions} />
        </div>
      ))}
    </div>
  );
};
