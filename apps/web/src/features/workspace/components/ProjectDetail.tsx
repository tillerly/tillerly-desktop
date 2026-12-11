import { useTranslation } from 'react-i18next';
import { useConnectors } from '@/features/connectors';
import { Async } from '@tillerly/ui/organisms/Async';
import { ENABLED_STATE, PROJECT_PLACE } from '../labels';
import { projectPlaceOf } from '../project-detail';
import { projectLocation } from '../project-row';
import type { KeyedEditing } from '@/lib/form/use-edits';
import type { ProjectFormValues } from '../form';
import { ProjectForm } from './ProjectForm';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface ProjectDetailProps {
  project: ProjectView;
  projects: readonly ProjectView[];
  editing: KeyedEditing<ProjectFormValues>;
}

// The project chosen, in the detail pane: whether the agents may work on it and where it is,
// its name, what git told of it — nothing typed —, then its form, once the connectors are read.
export const ProjectDetail = ({ project, projects, editing }: ProjectDetailProps) => {
  const { t } = useTranslation('workspace');
  const connectors = useConnectors();
  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-1 px-6 pt-6">
        <p className="text-xs text-text-3">
          {t('detail.state', {
            enabled: t(ENABLED_STATE[`${project.enabled}`]),
            place: t(PROJECT_PLACE[projectPlaceOf(project)]),
          })}
        </p>
        <h2 className="text-lg font-semibold tracking-tight">{project.name}</h2>
        <p className="font-mono text-2xs break-all text-text-3">
          {projectLocation(project).join(' · ')}
        </p>
      </header>
      <Async query={connectors}>
        {(list) => (
          <ProjectForm project={project} projects={projects} connectors={list} editing={editing} />
        )}
      </Async>
    </div>
  );
};
