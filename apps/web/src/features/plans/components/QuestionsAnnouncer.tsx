import { useTranslation } from 'react-i18next';
import { useNewlyAsked } from '../use-newly-asked';
import type { PlanQuestionView } from '@tillerly/contracts/plans/plans.types';

// Tells a screen reader, once, that a turn asked new questions. The region is mounted with the
// composer, whether or not a question is open, so that a change of its text is read.
export const QuestionsAnnouncer = ({ open }: { open: PlanQuestionView[] }) => {
  const { t } = useTranslation('plans');
  const asked = useNewlyAsked(open);
  return (
    <p role="status" className="sr-only">
      {asked > 0 ? t('questions.asked', { count: asked }) : ''}
    </p>
  );
};
