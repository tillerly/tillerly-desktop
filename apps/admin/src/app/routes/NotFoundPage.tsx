import { useTranslation } from 'react-i18next';
import { Link, useHref, useLocation } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Page } from '@tillerly/ui/templates/Page';
import type { WayHome } from './way-home';

// Page not found, in the main pane of the frame it was asked in: the address asked, in mono —
// whole, the panel's base with it, as the person typed it —, and one way back, to the organizations.
export const NotFoundPage = ({ home }: { home: WayHome }) => {
  const { t } = useTranslation('shell');
  const address = useHref(useLocation().pathname);
  return (
    <Page title={t('notFound.title')}>
      <EmptyState
        title={t('notFound.empty')}
        action={
          <Button variant="outline" size="sm" asChild>
            <Link to={home.to}>{t(home.label)}</Link>
          </Button>
        }
      >
        <span className="font-mono break-all">{address}</span>
      </EmptyState>
    </Page>
  );
};
