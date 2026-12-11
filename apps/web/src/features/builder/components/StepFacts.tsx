import { useTranslation } from 'react-i18next';
import { stepFactsOf } from '../ticket-facts';
import { BuilderFacts } from './BuilderFacts';
import { StepTimeline } from './StepTimeline';
import type {
  BuilderStepView,
  BuilderTicketDetailView,
} from '@tillerly/contracts/builder/builder.types';

interface StepFactsProps {
  ticket: BuilderTicketDetailView;
  step: BuilderStepView;
}

// A Step no session worked on — Pull request, CI, QA, Merge —, in place of a log: its facts, its
// error, and what happened to the ticket.
export const StepFacts = ({ ticket, step }: StepFactsProps) => {
  const { t } = useTranslation('builder');
  return (
    <div className="flex h-full max-w-xl flex-col gap-4 overflow-y-auto px-6 py-4">
      <BuilderFacts facts={stepFactsOf(step)} />
      {step.detail.error && <p className="text-sm text-destructive">{step.detail.error}</p>}
      <h2 className="text-sm font-medium">{t('facts.timeline')}</h2>
      <StepTimeline entries={ticket.timeline} />
    </div>
  );
};
