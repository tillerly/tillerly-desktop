import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';

// A first version's prompt (fromFirstVersion): it repeats what the Core instructions now say
// (07-PROMPTS.md, the migrated notice). Nothing on any other prompt.
export const MigratedNotice = ({ fromFirstVersion }: { fromFirstVersion: boolean }) => {
  const { t } = useTranslation('prompts');
  if (!fromFirstVersion) {
    return null;
  }
  return (
    <Notice level="warning" title={t('migrated.title')}>
      {t('migrated.description')}
    </Notice>
  );
};
