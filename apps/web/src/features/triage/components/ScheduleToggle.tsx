import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useUpdateProject } from '@/features/workspace';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { errorSentence } from '@/lib/http/error-sentence';
import { readsLogs } from '../triage-projects';
import {
  chosenScheduleOf,
  scheduleBodyOf,
  scheduleChoicesOf,
  shownScheduleOf,
} from '../schedule-form';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// The member's schedule of a project: Off or every N hours, saved as it is chosen — the
// choice shown while it saves, a refusal toasted and the row back to what the API holds. Disabled on
// a project without logs, whose triage the API refuses to turn on.
export const ScheduleToggle = ({ project }: { project: ProjectView }) => {
  const { t } = useTranslation('triage');
  const update = useUpdateProject();
  const saving = update.isPending ? update.variables.body : undefined;
  const choose = (value: string) => {
    const chosen = chosenScheduleOf(project, value);
    if (chosen === null) {
      return;
    }
    // The toast follows the promise: a refusal is said even once the row has moved on.
    void update
      .mutateAsync({ id: project.id, body: scheduleBodyOf(project, chosen.hours) })
      .then(undefined, (error: unknown) =>
        toast.error(t('schedule.notSaved', { name: project.name }), {
          description: errorSentence(error),
        }),
      );
  };
  return (
    <Segmented
      className="justify-self-start"
      size="sm"
      label={t('schedule.label', { name: project.name })}
      options={scheduleChoicesOf(project).map((choice) => ({
        value: choice.value,
        label: t(choice.label, { count: choice.hours ?? 0 }),
      }))}
      value={shownScheduleOf(project, saving)}
      onChange={choose}
      disabled={!readsLogs(project)}
    />
  );
};
