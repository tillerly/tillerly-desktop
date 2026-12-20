import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { ROOT_PATH } from '@/lib/pages/paths/frame';
import { clientOf } from './desktop';

// The way back from a page a link from outside opened — join, password (D180) — in Tillerly Desktop's
// window, which has no address bar: the dashboard's root. A browser has its own way, and gets nothing.
export const BackToTillerly = () => {
  const { t } = useTranslation('common');
  if (clientOf() !== 'desktop') {
    return null;
  }
  return (
    <Button asChild variant="outline" className="w-full">
      <Link to={ROOT_PATH}>{t('backToTillerly')}</Link>
    </Button>
  );
};
