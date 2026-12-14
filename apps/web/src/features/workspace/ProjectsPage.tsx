import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { EnabledCount } from './components/EnabledCount';
import { ProjectDetail } from './components/ProjectDetail';
import { ProjectList } from './components/ProjectList';
import { ProjectsSource } from './components/ProjectsSource';
import { projectEditsChanged, type ProjectFormValues } from './form';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { isUnlisted } from '@/lib/pages/selection';
import { selectedProjectOf } from './project-detail';
import { useProjects, useSettings } from './queries';
import { useKeyedEdits, type KeyedEditing } from '@/lib/form/use-edits';
import { useLeaveGuard } from '@/lib/form/use-leave-guard';
import { LeaveChangesDialog } from '@tillerly/ui/molecules/LeaveChangesDialog';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The sizes the member gave the panes of Projects, kept in the browser (D143).
const PANES_ID = 'projects';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('workspace');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

interface DetailProps {
  project: ProjectView | null;
  projects: readonly ProjectView[];
  editing: KeyedEditing<ProjectFormValues>;
}

// The detail pane: the project chosen, else what an empty list says.
const Detail = ({ project, projects, editing }: DetailProps) => {
  const { t } = useTranslation('workspace');
  if (project === null) {
    return <EmptyState>{t('detail.empty')}</EmptyState>;
  }
  return <ProjectDetail project={project} projects={projects} editing={editing} />;
};

// Settings › Projects (/settings/projects/:id): where the member's projects come from and every
// project in the main pane — enabled with its switch —, the project chosen configured in the detail
// pane beside it, a sheet on a narrow window. What the member changed is held here, so a sheet
// closed keeps it; leaving it unsaved asks first.
export const ProjectsPage = ({ id }: { id: string | null }) => {
  const { t } = useTranslation('workspace');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const settings = useSettings();
  const projects = useProjects();
  const selected = selectedProjectOf(id, projects.data);
  const editing = useKeyedEdits<ProjectFormValues>(selected?.id ?? null);
  const leaving = useLeaveGuard(projectEditsChanged(selected, editing.edits));
  // Choosing a row opens its sheet on a narrow window only: a wide one made narrow later opens it
  // from Details.
  const choose = () => setDetailsOpen(!wide);
  if (isUnlisted(id, projects.data)) {
    return <Navigate to={inShownTenant(PROJECTS_PATH)} replace />;
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPanes
        id={PANES_ID}
        wide={wide}
        label={t('detail.label')}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        detail={
          // What a failed read says is padded as the project's detail is; the detail pads itself,
          // its footer at the bottom of the pane.
          <div className="h-full *:data-[slot=field-error]:p-6">
            <Async query={projects}>
              {(list) => <Detail project={selected} projects={list} editing={editing} />}
            </Async>
          </div>
        }
        main={
          <div className="h-full overflow-y-auto">
            <Page
              title={t('page.title')}
              description={t('page.description')}
              actions={
                <>
                  <EnabledCount projects={projects.data} />
                  {!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
                </>
              }
            >
              <Async query={settings}>
                {(workspace) => <ProjectsSource settings={workspace} />}
              </Async>
              <ProjectList
                projects={projects}
                settings={settings.data}
                selectedId={selected?.id ?? null}
                onChoose={choose}
              />
            </Page>
          </div>
        }
      />
      <LeaveChangesDialog
        asking={leaving.asking}
        words={{
          title: t('leave.title', { name: selected?.name ?? '' }),
          description: t('leave.description'),
          confirmLabel: t('leave.confirm'),
          keepLabel: t('leave.keep'),
        }}
        onStay={leaving.stay}
        onLeave={() => {
          editing.reset();
          leaving.leave();
        }}
      />
    </div>
  );
};
