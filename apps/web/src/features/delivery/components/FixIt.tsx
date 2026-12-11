import type { FixPage } from '@tillerly/contracts/work/stops/stops.types';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { FIX_PAGE_NAMES, FIX_PATHS } from '../session-stop';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The page of Settings that fixes a session's failure (D159), on Work and on the session's page;
// none for a timeout or another failure.
export const FixIt = ({ page }: { page: FixPage | null }) => {
  const { t } = useTranslation('delivery');
  if (page === null) {
    return null;
  }
  return (
    <Button asChild size="sm" className="self-start">
      <Link to={inShownTenant(FIX_PATHS[page])}>{t(FIX_PAGE_NAMES[page])}</Link>
    </Button>
  );
};
