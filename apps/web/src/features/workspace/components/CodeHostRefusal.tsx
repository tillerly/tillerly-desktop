import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useConnectors } from '@/features/connectors';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { codeHostConnectorPathOf } from '../import-selection';

interface CodeHostRefusalProps {
  failed: boolean;
  // The code host the list read: '' when none was chosen nor answered.
  codeHost: string;
}

// Under a code host that refused the list (no credential, an expired one, a missing scope): where the
// credential is set — that code host's connector, or the first code host's when none was read.
export const CodeHostRefusal = ({ failed, codeHost }: CodeHostRefusalProps) => {
  const { t } = useTranslation('workspace');
  const connectors = useConnectors();
  if (!failed) {
    return null;
  }
  return (
    <Link
      to={inShownTenant(codeHostConnectorPathOf(connectors.data, codeHost))}
      className={`text-sm ${linkClassName}`}
    >
      {t('import.connectors')}
    </Link>
  );
};
