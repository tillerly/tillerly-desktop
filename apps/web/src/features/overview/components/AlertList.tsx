import { ArrowRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { ALERT_GLYPH, alertKeyOf } from '../alert-rules';
import type { Alert } from '@tillerly/contracts/overview/overview.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// What the member must do for the agents to keep running, each a row across the page with the page
// where to do it (D138): its glyph, its title in bold, the API's message, and **Fix it →**. The title
// and the message are the API's: it names what is wrong and where. With none, nothing: not even the
// space of an empty list.
export const AlertList = ({ alerts }: { alerts: readonly Alert[] }) => {
  const { t } = useTranslation('overview');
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
          <Link
            to={inShownTenant(alert.link)}
            className={cn(linkClassName, 'inline-flex shrink-0 items-center gap-1')}
          >
            {t('alerts.fixIt')}
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ))}
    </div>
  );
};
