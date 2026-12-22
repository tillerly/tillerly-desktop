import { useTranslation } from 'react-i18next';
import { useConnectors } from '@/features/connectors';
import { useProjects } from '@/features/workspace';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { notCheckedOf, triageProjectsOf } from '../triage-projects';
import { PROJECT_HEADS_GRID } from '../triage-rows';
import { TriageProjectRow } from './TriageProjectRow';
import { ProjectsSettingsLink } from './ProjectsSettingsLink';

// The heads of the columns, for the eye: each row's cells say what they are to a screen reader.
const Heads = () => {
  const { t } = useTranslation('triage');
  return (
    <div aria-hidden className={PROJECT_HEADS_GRID}>
      <span>{t('projects.columns.project')}</span>
      <span>{t('projects.columns.schedule')}</span>
      <span>{t('projects.columns.now')}</span>
    </div>
  );
};

// Why some projects' schedules are disabled, and where a Logs connector is chosen.
const Footnote = () => {
  const { t } = useTranslation('triage');
  return (
    <p className="px-2 text-xs text-text-3">
      <ProjectsSettingsLink before={t('projects.footnote')} />
    </p>
  );
};

// The enabled projects, each with the connector its errors are read in, the member's
// schedule of it and its triage now.
export const TriageProjects = () => {
  const { t } = useTranslation('triage');
  const projects = useProjects();
  const notChecked = notCheckedOf(useConnectors().data);
  return (
    <section aria-label={t('projects.title')} className="@container flex flex-col gap-4">
      <Async
        query={projects}
        isEmpty={(all) => triageProjectsOf(all).length === 0}
        empty={
          <EmptyState>
            <ProjectsSettingsLink before={t('projects.empty')} />
          </EmptyState>
        }
      >
        {(all) => (
          <div>
            <Heads />
            <ul className="flex flex-col border-t border-row-border">
              {triageProjectsOf(all).map((project) => (
                <TriageProjectRow key={project.id} project={project} notChecked={notChecked} />
              ))}
            </ul>
          </div>
        )}
      </Async>
      <Footnote />
    </section>
  );
};
