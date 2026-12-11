import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import { FieldDescription, FieldLegend, FieldSet } from '@tillerly/ui/atoms/field';
import { Popover, PopoverContent, PopoverTrigger } from '@tillerly/ui/atoms/popover';
import { RadioGroup } from '@tillerly/ui/atoms/radio-group';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ChoiceCard } from '@tillerly/ui/molecules/ChoiceCard';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { START_MODE, START_MODES, startModeOf } from '../builder-start';
import { useStartForm } from '../use-start-form';
import { StartFields } from './StartFields';
import type { ProjectTicketRepository } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

interface StartWorkflowProps {
  ticketKey: string;
  // The projects it can start in, those whose filters read it first (D132): it starts in one of them.
  repositories: ProjectTicketRepository[];
  // The new branch it starts on when no existing one is chosen (D136); null when not known.
  newBranch: string | null;
}

// Start Workflow on a bug's item of Work: one quiet button, which opens what Start asks — the project,
// the branch, and the way it starts, each way said in a sentence. One write: its button spins, its
// refusal is said under it, and a ticket started is told by a toast while the page stays where it
// is.
export const StartWorkflow = ({ ticketKey, repositories, newBranch }: StartWorkflowProps) => {
  const { t } = useTranslation('builder');
  const id = useId();
  const form = useStartForm({
    ticketKey,
    repositories,
    onStarted: (started, mode) => toast.success(t(START_MODE[mode].started, { key: started.key })),
  });
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="xs" variant="outline" aria-label={t('start.title', { key: ticketKey })}>
          {t('start.open')}
        </Button>
      </PopoverTrigger>
      {/* As high as the room the window leaves it, scrolling inside: the page's pane scrolls, not the
          window (D138), so nothing else brings its foot into view. */}
      <PopoverContent
        align="end"
        className="flex max-h-(--radix-popover-content-available-height) w-80 flex-col gap-4 overflow-y-auto text-left"
      >
        <h3 className="text-sm font-medium">{t('start.title', { key: ticketKey })}</h3>
        <StartFields form={form} repositories={repositories} newBranch={newBranch} />
        <FieldSet className="gap-2">
          <FieldLegend id={`${id}-mode`} variant="label" className="mb-0">
            {t('start.mode')}
          </FieldLegend>
          <RadioGroup
            value={form.mode}
            onValueChange={(value) => form.setMode(startModeOf(value))}
            aria-labelledby={`${id}-mode`}
          >
            {START_MODES.map((option) => (
              <ChoiceCard
                key={option}
                id={`${id}-${option}`}
                value={option}
                title={t(START_MODE[option].label)}
              >
                <FieldDescription>{t(START_MODE[option].description)}</FieldDescription>
              </ChoiceCard>
            ))}
          </RadioGroup>
        </FieldSet>
        <div className="flex flex-col items-end gap-2">
          <BusyButton size="sm" busy={form.start.isPending} onClick={form.submit}>
            {t('start.submit')}
          </BusyButton>
          <ErrorNotice error={form.start.error} />
        </div>
      </PopoverContent>
    </Popover>
  );
};
