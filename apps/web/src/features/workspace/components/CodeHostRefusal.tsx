import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { CONNECTORS_PATH } from '@/lib/pages/paths/connectors';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Under a code host that refused the list (no credential, an expired one, a missing scope): where the
// credential is set.
export const CodeHostRefusal = ({ failed }: { failed: boolean }) => {
  const { t } = useTranslation('workspace');
  if (!failed) {
    return null;
  }
  return (
    <Link to={inShownTenant(CONNECTORS_PATH)} className={`text-sm ${linkClassName}`}>
      {t('import.connectors')}
    </Link>
  );
};
