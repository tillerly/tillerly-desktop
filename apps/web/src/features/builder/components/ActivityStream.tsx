import { useTranslation } from 'react-i18next';
import { SessionStream } from './SessionStream';
import { StepFacts } from './StepFacts';
import type {
  BuilderStepView,
  BuilderTicketDetailView,
} from '@tillerly/contracts/builder/builder.types';

interface ActivityStreamProps {
  ticket: BuilderTicketDetailView;
  step: BuilderStepView | null;
}

// The middle of a Builder ticket's page: the attempt of the Step chosen on the rail — its session's
// log when a session worked on it, else its facts and what happened to the ticket.
export const ActivityStream = ({ ticket, step }: ActivityStreamProps) => {
  const { t } = useTranslation('builder');
  if (step === null) {
    return <p className="px-6 py-4 text-sm text-text-3">{t('stream.none')}</p>;
  }
  const runId = step.detail.runId;
  if (runId === undefined) {
    return <StepFacts ticket={ticket} step={step} />;
  }
  return <SessionStream key={runId} runId={runId} step={step.step} />;
};
