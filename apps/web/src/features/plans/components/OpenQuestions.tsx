import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { stepNumberOf } from '@tillerly/ui/lib/format/format';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  openIdsOf,
  QUESTIONS_LOCK,
  questionStepOf,
  type QuestionPick,
  type QuestionsLock,
} from '../questions';
import type { PlansKey } from '../labels';
import { QuestionCard } from './QuestionCard';
import type { PlanQuestionView } from '@tillerly/contracts/plans/plans.types';

// Why the questions are read, not answered, when that is not said elsewhere.
const QuestionsHint = ({ hint }: { hint: PlansKey | null }) => {
  const { t } = useTranslation('plans');
  if (hint === null) {
    return null;
  }
  return <p className="text-xs text-muted-foreground">{t(hint)}</p>;
};

interface OpenQuestionsProps {
  open: PlanQuestionView[];
  // A question's pick: the member's, its recommendation until they chose, or none on a
  // colleague's plan.
  pickOf: (questionId: string) => QuestionPick;
  lock: QuestionsLock;
  onChoose: (questionId: string, choice: string) => void;
  onWrite: (questionId: string, own: string) => void;
}

// One question at a time: where the member is among them, the way to the one before and
// the one after, and the question shown.
const QuestionSteps = ({ open, pickOf, lock, onChoose, onWrite }: OpenQuestionsProps) => {
  const { t } = useTranslation('plans');
  const headingId = useId();
  const [index, setIndex] = useState(0);
  const step = questionStepOf(index, open.length);
  const question = open[step.index];
  const { locked, hint } = QUESTIONS_LOCK[lock];
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="text-sm font-medium">
            {t('questions.title', { count: open.length })}
          </h2>
          <QuestionsHint hint={hint} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span role="status" className="mr-1 font-mono text-xs text-text-3">
            {t('questions.position', { index: step.index + 1, count: open.length })}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('questions.previous')}
            disabled={!step.canPrevious}
            onClick={() => setIndex(step.index - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('questions.next')}
            disabled={!step.canNext}
            onClick={() => setIndex(step.index + 1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
      <QuestionCard
        key={question.id}
        question={question}
        number={stepNumberOf(step.index)}
        pick={pickOf(question.id)}
        locked={locked}
        onChoose={(choice) => onChoose(question.id, choice)}
        onWrite={(own) => onWrite(question.id, own)}
      />
    </section>
  );
};

// The planner's open questions, last in the reading column, one at a time, answered by
// the composer under it — or, on a colleague's plan, read only. A turn that asks again starts them
// over from the first. Nothing while no question is open.
export const OpenQuestions = (props: OpenQuestionsProps) => {
  if (props.open.length === 0) {
    return null;
  }
  return (
    <QuestionSteps
      key={openIdsOf(props.open)}
      open={props.open}
      pickOf={props.pickOf}
      lock={props.lock}
      onChoose={props.onChoose}
      onWrite={props.onWrite}
    />
  );
};
