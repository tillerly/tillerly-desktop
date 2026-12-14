import { useState } from 'react';
import { stepNumberOf } from '@tillerly/ui/lib/format/format';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  answersOf,
  NO_PICKS,
  pickOf,
  QuestionCard,
  withChoice,
  withOwn,
  type QuestionPicks,
} from '@/features/plans';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useAnswerHumanAction } from '../queries';
import { questionsOf } from '../session-stop';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// A refusal is the mutation's error, said under the button by ErrorNotice.
const SAID_UNDER_IT = () => undefined;

// The questions of a session that stopped (D159): each with its recommendation picked, its
// other answers and Other, answered together; Answer and resume sends them and resumes the ticket.
export const StopQuestions = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const [picks, setPicks] = useState<QuestionPicks>(NO_PICKS);
  const answer = useAnswerHumanAction();
  const questions = questionsOf(action.stop);
  // The toast follows the promise: the item answered leaves the open ones, and this form with it.
  const send = () =>
    void answer
      .mutateAsync({ id: action.id, body: { answers: answersOf(questions, picks) } })
      .then(
        () => toast.success(t('stop.resumes', { key: action.ticketKey ?? action.projectName })),
        SAID_UNDER_IT,
      );
  return (
    <div className="flex flex-col gap-5">
      {questions.map((question, index) => (
        <QuestionCard
          key={question.id}
          question={question}
          number={stepNumberOf(index)}
          pick={pickOf(picks, question.id)}
          locked={answer.isPending}
          onChoose={(choice) => setPicks(withChoice(picks, question.id, choice))}
          onWrite={(own) => setPicks(withOwn(picks, question.id, own))}
        />
      ))}
      <div className="flex flex-col items-end gap-1">
        <BusyButton busy={answer.isPending} onClick={send}>
          {answer.isPending ? t('stop.answering') : t('stop.answerAndResume')}
        </BusyButton>
        <ErrorNotice error={answer.error} />
      </div>
    </div>
  );
};
