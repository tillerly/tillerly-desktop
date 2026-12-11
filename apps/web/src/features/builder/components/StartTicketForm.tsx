import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useActors } from '@/features/actors';
import { useMyActiveRuns } from '@/features/runs';
import { ToggleGroup, ToggleGroupItem } from '@tillerly/ui/atoms/toggle-group';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { NumberedSteps } from '@tillerly/ui/molecules/NumberedSteps';
import { START_MODE, START_MODES, startModeOr, type StartMode } from '../builder-start';
import { NEXT_STEPS, resolverSlotsOf, slotLineOf } from '../start-detail';
import { useStartForm, type StartedHandler } from '../use-start-form';
import { StartFields } from './StartFields';
import type { ProjectTicketView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// What happens once it starts, by the way chosen: the slot's line last, with how many are free when
// the member's resolvers and sessions are read.
const NextSteps = ({ mode }: { mode: StartMode }) => {
  const { t } = useTranslation('builder');
  const id = useId();
  const actors = useActors();
  const runs = useMyActiveRuns();
  const lines = NEXT_STEPS[mode]
    .map((key) => t(key))
    .concat(slotLineOf(resolverSlotsOf(actors.data, runs.data)));
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="sr-only">
        {t('start.next.title')}
      </h3>
      <NumberedSteps steps={lines} />
    </section>
  );
};

interface StartTicketFormProps {
  ticket: ProjectTicketView;
  onStarted: StartedHandler;
}

// The Start of the ticket chosen on Start Workflow: where it starts, its branch, with a plan or
// without, what happens next, and Start Workflow at the foot of the pane.
export const StartTicketForm = ({ ticket, onStarted }: StartTicketFormProps) => {
  const { t } = useTranslation('builder');
  const form = useStartForm({
    ticketKey: ticket.key,
    repositories: ticket.repositories,
    onStarted,
  });
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-4">
        <StartFields form={form} repositories={ticket.repositories} newBranch={ticket.newBranch} />
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          aria-label={t('start.mode')}
          value={form.mode}
          onValueChange={(value) => form.setMode(startModeOr(value, form.mode))}
        >
          {START_MODES.map((option) => (
            <ToggleGroupItem key={option} value={option}>
              {t(START_MODE[option].label)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <NextSteps mode={form.mode} />
      </div>
      <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-background pt-4 pb-6">
        <BusyButton className="w-full" busy={form.start.isPending} onClick={form.submit}>
          {t('start.submit')}
        </BusyButton>
        <ErrorNotice error={form.start.error} />
      </div>
    </div>
  );
};
