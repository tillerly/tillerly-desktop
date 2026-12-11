import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@tillerly/ui/atoms/badge';
import { FieldDescription, FieldLegend, FieldSet } from '@tillerly/ui/atoms/field';
import { RadioGroup } from '@tillerly/ui/atoms/radio-group';
import {
  isOwnPicked,
  optionChoicesOf,
  OWN,
  RECOMMENDED,
  type AskedQuestion,
  type QuestionPick,
} from '../questions';
import { ChoiceCard } from '@tillerly/ui/molecules/ChoiceCard';
import { OwnAnswer } from './OwnAnswer';

interface QuestionCardProps {
  question: AskedQuestion;
  // Its number among the open ones: 01, 02, 03.
  number: string;
  pick: QuestionPick;
  // While the planner answers, the question can be read, not answered.
  locked: boolean;
  onChoose: (choice: string) => void;
  onWrite: (own: string) => void;
}

// One open question: the answer the planner — or a stopped session (D159) — recommends, with why,
// the other answers it offers, and the member's own.
export const QuestionCard = ({
  question,
  number,
  pick,
  locked,
  onChoose,
  onWrite,
}: QuestionCardProps) => {
  const { t } = useTranslation('plans');
  const id = useId();
  return (
    <FieldSet className="gap-2">
      <FieldLegend id={`${id}-question`} variant="label" className="mb-0 flex items-baseline gap-2">
        <span className="font-mono text-xs text-text-3">{number}</span>
        {question.question}
      </FieldLegend>
      <RadioGroup
        value={pick.choice}
        onValueChange={onChoose}
        disabled={locked}
        aria-labelledby={`${id}-question`}
      >
        <ChoiceCard
          id={`${id}-${RECOMMENDED}`}
          value={RECOMMENDED}
          title={
            <>
              {question.recommendation}
              <Badge variant="outline">{t('questions.recommended')}</Badge>
            </>
          }
        >
          <FieldDescription>{question.why}</FieldDescription>
        </ChoiceCard>
        {optionChoicesOf(question).map((option) => (
          <ChoiceCard
            key={option.value}
            id={`${id}-${option.value}`}
            value={option.value}
            title={option.text}
          />
        ))}
        <ChoiceCard id={`${id}-${OWN}`} value={OWN} title={t('questions.another')} />
      </RadioGroup>
      <OwnAnswer shown={isOwnPicked(pick)} value={pick.own} disabled={locked} onChange={onWrite} />
    </FieldSet>
  );
};
