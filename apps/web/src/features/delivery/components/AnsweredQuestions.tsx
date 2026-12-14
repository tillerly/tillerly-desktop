import { useTranslation } from 'react-i18next';
import { stepNumberOf } from '@tillerly/ui/lib/format/format';
import { questionsOf } from '../session-stop';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// The questions of a session that stopped, answered: each with the member's answer (D159).
export const AnsweredQuestions = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  return (
    <ol className="flex flex-col gap-3">
      {questionsOf(action.stop).map((question, index) => (
        <li key={question.id} className="flex flex-col gap-1">
          <p className="flex items-baseline gap-2 text-sm font-medium">
            <span className="font-mono text-xs text-text-3">{stepNumberOf(index)}</span>
            {question.question}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('stop.answer', { answer: question.answer ?? '' })}
          </p>
        </li>
      ))}
    </ol>
  );
};
