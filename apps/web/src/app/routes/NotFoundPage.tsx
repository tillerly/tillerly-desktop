import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Page } from '@tillerly/ui/templates/Page';
import type { WayHome } from './way-home';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Page not found, in the main pane of the frame it was asked in: the address asked, in mono,
// and one way back, to the home of whoever asks.
export const NotFoundPage = ({ home }: { home: WayHome }) => {
  const { t } = useTranslation('shell');
  const { pathname } = useLocation();
  return (
    <Page title={t('notFound.title')}>
      <EmptyState
        title={t('notFound.empty')}
        action={
          <Button variant="outline" size="sm" asChild>
            <Link to={inShownTenant(home.to)}>{t(home.label)}</Link>
          </Button>
        }
      >
        <span className="font-mono break-all">{pathname}</span>
      </EmptyState>
    </Page>
  );
};
