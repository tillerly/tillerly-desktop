import { DEFAULT_TRIAGE_WINDOW_HOURS } from '@tillerly/contracts/triage-schedules/triage-schedules.constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { toast } from 'sonner';
import { useProjects } from '@/features/workspace';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Async } from '@tillerly/ui/organisms/Async';
import { useRunTriage } from '../queries';
import { readableProjectsOf } from '../triage-projects';
import { ProjectsSettingsLink } from './ProjectsSettingsLink';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface NewTriageFormProps {
  projects: readonly ProjectView[];
  onDone: () => void;
}

// The project to triage, the first one chosen, and how far back its triage reads for the member
// (their schedule of it, D60); Run queues it once, and its refusal stays here.
const NewTriageForm = ({ projects, onDone }: NewTriageFormProps) => {
  const { t } = useTranslation('triage');
  const { t: tc } = useTranslation(UI_NAMESPACE);
  const run = useRunTriage();
  const [projectId, setProjectId] = useState(() => projects[0]?.id ?? '');
  const chosen = projects.find((project) => project.id === projectId);
  const name = chosen?.name ?? '';
  const windowHours = chosen?.triage.maxWindowHours ?? DEFAULT_TRIAGE_WINDOW_HOURS;
  const start = () =>
    run.mutate(projectId, {
      onSuccess: () => {
        toast.success(t('new.queued', { name }));
        onDone();
      },
    });
  return (
    <>
      <FormField label={t('new.project')} description={t('new.window', { count: windowHours })}>
        {(id, describedBy) => (
          <NativeSelect
            id={id}
            aria-describedby={describedBy}
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
          >
            {projects.map((project) => (
              <NativeSelectOption key={project.id} value={project.id}>
                {project.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <ErrorNotice error={run.error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {tc('cancel')}
        </Button>
        <BusyButton busy={run.isPending} onClick={start}>
          {t('new.run')}
        </BusyButton>
      </DialogFooter>
    </>
  );
};

interface NewTriageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// New triage: a triage of one project, queued now whatever its schedule.
export const NewTriageDialog = ({ open, onOpenChange }: NewTriageDialogProps) => {
  const { t } = useTranslation('triage');
  const projects = useProjects();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('new.title')}</DialogTitle>
          <DialogDescription>{t('new.description')}</DialogDescription>
        </DialogHeader>
        {open && (
          <Async
            query={projects}
            isEmpty={(all) => readableProjectsOf(all).length === 0}
            empty={
              <EmptyState>
                <ProjectsSettingsLink before={t('new.none')} />
              </EmptyState>
            }
          >
            {(all) => (
              <NewTriageForm
                projects={readableProjectsOf(all)}
                onDone={() => onOpenChange(false)}
              />
            )}
          </Async>
        )}
      </DialogContent>
    </Dialog>
  );
};
