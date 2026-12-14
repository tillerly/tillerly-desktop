import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useProjects } from '@/features/workspace';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { Async } from '@tillerly/ui/organisms/Async';
import { triageProjectsOf } from '../triage-projects';
import { PROJECT_HEADS_GRID } from '../triage-rows';
import { TriageProjectRow } from './TriageProjectRow';
import { inShownTenant } from '@/lib/pages/tenant-paths';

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
      {t('projects.footnote')}{' '}
      <Link to={inShownTenant(PROJECTS_PATH)} className={linkClassName}>
        {t('projects.footnoteLink')}
      </Link>
    </p>
  );
};

// The enabled projects, each with the connector its errors are read in, the member's
// schedule of it and its triage now.
export const TriageProjects = () => {
  const { t } = useTranslation('triage');
  const projects = useProjects();
  return (
    <section aria-label={t('projects.title')} className="@container flex flex-col gap-4">
      <Async
        query={projects}
        isEmpty={(all) => triageProjectsOf(all).length === 0}
        empty={<EmptyState>{t('projects.empty')}</EmptyState>}
      >
        {(all) => (
          <div>
            <Heads />
            <ul className="flex flex-col border-t border-row-border">
              {triageProjectsOf(all).map((project) => (
                <TriageProjectRow key={project.id} project={project} />
              ))}
            </ul>
          </div>
        )}
      </Async>
      <Footnote />
    </section>
  );
};
