import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { toast } from 'sonner';
import { useUpdateProject } from '@/features/workspace';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { WINDOW_FIELD_ISSUES, windowBodyOf } from '../schedule-form';
import { WindowField } from './WindowField';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface WindowDialogProps {
  project: ProjectView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const WindowForm = ({ project, onDone }: { project: ProjectView; onDone: () => void }) => {
  const { t } = useTranslation('triage');
  const { t: tc } = useTranslation(UI_NAMESPACE);
  const update = useUpdateProject();
  const [value, setValue] = useState(() => String(project.triage.maxWindowHours));
  const form = useSchemaForm(
    () => windowBodyOf(project, value),
    (body) =>
      update.mutate(
        { id: project.id, body },
        {
          onSuccess: () => {
            toast.success(t('window.saved', { name: project.name }));
            onDone();
          },
        },
      ),
    WINDOW_FIELD_ISSUES,
    update,
  );
  return (
    <>
      <WindowField value={value} onChange={setValue} />
      <ErrorNotice error={update.error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {tc('cancel')}
        </Button>
        <BusyButton busy={update.isPending} onClick={form.submit}>
          {t('window.save')}
        </BusyButton>
      </DialogFooter>
    </>
  );
};

// How far back a project's triage reads (D60), from its row's menu: on its schedule and by hand, so
// set whether the schedule is on or off. Seeded each time it opens.
export const WindowDialog = ({ project, open, onOpenChange }: WindowDialogProps) => {
  const { t } = useTranslation('triage');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('window.title', { name: project.name })}</DialogTitle>
          <DialogDescription>{t('window.description')}</DialogDescription>
        </DialogHeader>
        {open && <WindowForm project={project} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
};
