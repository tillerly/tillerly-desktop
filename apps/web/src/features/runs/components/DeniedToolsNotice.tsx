import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { listOf } from '../run-facts';

// The tools the harness refused the agent during the session, and where they are allowed.
export const DeniedToolsNotice = ({ denials }: { denials: readonly string[] }) => {
  const { t } = useTranslation('runs');
  if (denials.length === 0) {
    return null;
  }
  return (
    <Notice title={t('notices.deniedTools')}>
      <span className="font-mono text-xs">{listOf(denials)}</span>
      <p>{t('notices.deniedToolsHelp')}</p>
    </Notice>
  );
};
