import type { ProjectsSource as Source } from '@tillerly/runner/protocol/settings/settings.types';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { type FolderListing, useFolderListing } from '../queries';
import { CodeHostSource } from './CodeHostSource';
import { ProjectsSourceChoice } from './ProjectsSourceChoice';
import { RepositoriesFolder } from './RepositoriesFolder';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

interface SourcePanelProps {
  settings: WorkspaceSettings;
  listing: FolderListing;
}

// What sits under the choice, by where the member's projects come from.
const SOURCE_PANEL: Record<Source, ComponentType<SourcePanelProps>> = {
  folder: RepositoriesFolder,
  code_host: CodeHostSource,
};

// Where the member's projects come from, above them: the choice, then their folder or the
// import. One listing of the folder for the two, by the member's Runner: the choice asks
// it when the folder comes back, the folder's button when it is saved, and what it found is under the
// folder.
export const ProjectsSource = ({ settings }: { settings: WorkspaceSettings }) => {
  const { t } = useTranslation('workspace');
  const listing = useFolderListing();
  const Panel = SOURCE_PANEL[settings.projectsSource];
  return (
    <section aria-label={t('source.label')} className="flex flex-col gap-4 border-b pb-6">
      <ProjectsSourceChoice settings={settings} listing={listing} />
      <Panel settings={settings} listing={listing} />
    </section>
  );
};
