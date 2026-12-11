import { CONNECTOR_ROLES } from '@tillerly/contracts/projects/projects.constants';
import { useTranslation } from 'react-i18next';
import { Async } from '@tillerly/ui/organisms/Async';
import { ROLE_LABEL } from '../labels';
import { PROJECT_HEADS_GRID } from '../project-rows';
import type { useProjects } from '../queries';
import { NoProjects } from './NoProjects';
import { ProjectListRow } from './ProjectListRow';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

// The heads of the columns, for the eye: each row's cells say what they are to a screen reader.
const Heads = () => {
  const { t } = useTranslation('workspace');
  return (
    <div aria-hidden className={PROJECT_HEADS_GRID}>
      <span />
      <span>{t('columns.repository')}</span>
      {CONNECTOR_ROLES.map((role) => (
        <span key={role}>{t(ROLE_LABEL[role])}</span>
      ))}
    </div>
  );
};

interface ProjectListProps {
  projects: ReturnType<typeof useProjects>;
  // Where the member's projects come from: what the empty list says; the folder's words while read.
  settings: WorkspaceSettings | undefined;
  // The project configured in the detail pane.
  selectedId: string | null;
  onChoose: () => void;
}

// Every project, in the API's order — enabled first, then by name —: the switch, the repository
// and its base branch, its connector of each role; the one configured marked. Under them, what
// enabling one gives the agents.
export const ProjectList = ({ projects, settings, selectedId, onChoose }: ProjectListProps) => {
  const { t } = useTranslation('workspace');
  return (
    <section aria-label={t('projects.title')} className="@container flex flex-col gap-4">
      <Async
        query={projects}
        isEmpty={(list) => list.length === 0}
        empty={<NoProjects settings={settings} />}
      >
        {(list) => (
          <div>
            <Heads />
            <ul className="flex flex-col border-t border-row-border">
              {list.map((project) => (
                <ProjectListRow
                  key={project.id}
                  project={project}
                  projects={list}
                  selected={project.id === selectedId}
                  onChoose={onChoose}
                />
              ))}
            </ul>
          </div>
        )}
      </Async>
      <p className="px-2 text-xs text-text-3">{t('projects.footnote')}</p>
    </section>
  );
};
