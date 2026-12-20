import type { BuilderStep, BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { useTranslation } from 'react-i18next';
import { cn } from '@tillerly/ui/lib/utils';
import { RAIL_SEGMENT, STEP_LABEL } from '../labels';
import { stepStateOf } from '../ticket-facts';
import { FlowDialog } from './FlowDialog';

interface StepRailProps {
  ticket: BuilderTicketView;
  // The Step whose attempt the stream shows.
  selected: BuilderStep | null;
  onSelect: (step: BuilderStep) => void;
}

// The seven Steps of a Builder ticket under its header (D141, design/dashboard/03-COMPONENTS.md,
// StepRail): a segment per Step in its state, its name under it, the current one bold. Each is a
// button that shows its attempt in the stream; Show the flow opens the canvas.
export const StepRail = ({ ticket, selected, onSelect }: StepRailProps) => {
  const { t } = useTranslation('builder');
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <div
        role="group"
        aria-label={t('rail.label', { key: ticket.key })}
        className="grid min-w-64 flex-1 grid-cols-7 gap-1"
      >
        {ticket.steps.map((view) => (
          <button
            key={view.step}
            type="button"
            aria-pressed={view.step === selected}
            aria-label={t('rail.step', {
              step: t(STEP_LABEL[view.step]),
              state: stepStateOf(view),
            })}
            onClick={() => onSelect(view.step)}
            className="group/step flex min-w-0 flex-col gap-1.5 rounded-sm pb-0.5 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span
              data-state={view.state}
              className={cn('h-1 rounded-full', RAIL_SEGMENT[view.state])}
            />
            <span
              className={cn(
                'text-xs leading-tight text-pretty text-text-3 underline-offset-4 group-hover/step:text-foreground',
                view.step === ticket.currentStep && 'font-semibold text-foreground',
                view.step === selected && 'underline',
              )}
            >
              {t(STEP_LABEL[view.step])}
            </span>
          </button>
        ))}
      </div>
      <FlowDialog ticket={ticket} onSelectStep={onSelect} />
    </div>
  );
};
