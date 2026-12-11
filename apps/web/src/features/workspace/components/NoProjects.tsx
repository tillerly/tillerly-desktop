import { DEFAULT_PROJECTS_SOURCE } from '@tillerly/contracts/settings/settings.constants';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { NO_PROJECTS_HINT } from '../labels';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

// No project yet: how to get some, by where the member's projects come from (the folder's words
// while the settings are read).
export const NoProjects = ({ settings }: { settings: WorkspaceSettings | undefined }) => {
  const { t } = useTranslation('workspace');
  return (
    <EmptyState title={t('projects.empty.title')}>
      {t(NO_PROJECTS_HINT[settings?.projectsSource ?? DEFAULT_PROJECTS_SOURCE])}
    </EmptyState>
  );
};
