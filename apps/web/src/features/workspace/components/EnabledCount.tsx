import { useTranslation } from 'react-i18next';
import { enabledCount } from '../project-row';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// In the page's header, once the projects are read: how many the agents may work on, of how many.
export const EnabledCount = ({ projects }: { projects: readonly ProjectView[] | undefined }) => {
  const { t } = useTranslation('workspace');
  if (projects === undefined) {
    return null;
  }
  return (
    <span className="text-sm text-text-3">
      {t('page.count', { enabled: enabledCount(projects), total: projects.length })}
    </span>
  );
};
