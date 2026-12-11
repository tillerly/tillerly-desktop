import { useTranslation } from 'react-i18next';
import { AskCard } from '@tillerly/ui/molecules/AskCard';
import { STEP_LABEL } from '../labels';
import { askOf } from '../ticket-ask';
import { PullRequestActionButton, StepActionButton } from './StepActionButton';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

// What the ticket asks of the member, at the foot of its page: the Step that waits, what
// for, why it failed, and its action first, the pull request's beside it. Nothing while nothing waits
// for them.
export const TicketAskCard = ({ ticket }: { ticket: BuilderTicketView }) => {
  const { t } = useTranslation('builder');
  const ask = askOf(ticket);
  if (ask === null) {
    return null;
  }
  return (
    <AskCard
      title={t(ask.title, { step: t(STEP_LABEL[ask.step]) })}
      note={ask.error}
      actions={
        <>
          <StepActionButton ticket={ticket} step={ask.step} variant="default" />
          <PullRequestActionButton ticket={ticket} />
        </>
      }
    >
      {t(ask.text)}
    </AskCard>
  );
};
