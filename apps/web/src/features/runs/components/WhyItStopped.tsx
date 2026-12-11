import type { RunFailureKind } from '@tillerly/runner/protocol/runs/runs.types';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { FixIt, workActionPath } from '@/features/delivery';
import { questionNumberOf } from '@/features/plans';
import { dateTime } from '@tillerly/ui/lib/format/format';
import { Button } from '@tillerly/ui/atoms/button';
import { STOP_FAILURE } from '../why-it-stopped';
import type { StopQuestionView, SessionStopView } from '@tillerly/contracts/work/stops/stops.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// A question's answer, once given; until then, that it waits, and where it is answered.
const QuestionAnswer = ({
  question,
  humanActionId,
}: {
  question: StopQuestionView;
  humanActionId: string;
}) => {
  const { t } = useTranslation('runs');
  if (question.answer !== null) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('stop.answered', {
          answer: question.answer,
          at: dateTime(question.answeredAt),
        })}
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      {t('stop.waiting')}
      <Button asChild size="sm" variant="outline">
        <Link to={inShownTenant(workActionPath(humanActionId))}>{t('stop.answerInWork')}</Link>
      </Button>
    </p>
  );
};

// What the session tried, in its own words; nothing when it said nothing (a failure).
const Tried = ({ tried }: { tried: string | null }) => {
  if (tried === null) {
    return null;
  }
  return <p className="text-sm whitespace-pre-wrap">{tried}</p>;
};

// What stopped a failed session, by its kind; nothing for one that asked.
const Failure = ({ kind }: { kind: RunFailureKind | null }) => {
  const { t } = useTranslation('runs');
  if (kind === null) {
    return null;
  }
  return <p className="text-sm">{t(STOP_FAILURE[kind])}</p>;
};

// Its questions with their answers; nothing for a failure, which asked none.
const Questions = ({ stop }: { stop: SessionStopView }) => {
  if (!stop.questions.length) {
    return null;
  }
  return (
    <ol className="flex flex-col gap-3">
      {stop.questions.map((question, index) => (
        <li key={question.id} className="flex flex-col gap-1">
          <p className="flex items-baseline gap-2 text-sm font-medium">
            <span className="font-mono text-xs text-text-3">{questionNumberOf(index)}</span>
            {question.question}
          </p>
          <QuestionAnswer question={question} humanActionId={stop.humanActionId} />
        </li>
      ))}
    </ol>
  );
};

// Why a resolver's session stopped or failed (D159), last in its detail pane: what it tried,
// in its own words, and its questions with their answers — or what stopped it, and where that is
// fixed. Nothing for a session that did neither.
export const WhyItStopped = ({ stop }: { stop: SessionStopView | null }) => {
  const { t } = useTranslation('runs');
  if (stop === null) {
    return null;
  }
  return (
    <section aria-labelledby="run-stop" className="flex flex-col gap-3">
      <h2 id="run-stop" className="text-sm font-medium">
        {t('stop.title')}
      </h2>
      <Tried tried={stop.tried} />
      <Failure kind={stop.failureKind} />
      <Questions stop={stop} />
      <FixIt page={stop.fixPage} />
    </section>
  );
};
