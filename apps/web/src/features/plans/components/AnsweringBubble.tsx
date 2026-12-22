import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { runPath } from '@/lib/pages/paths/runs';
import { Bubble, BubbleContent } from '@tillerly/ui/atoms/bubble';
import { Message, MessageContent } from '@tillerly/ui/atoms/message';
import { MessageScrollerItem } from '@tillerly/ui/atoms/message-scroller';
import { Spinner } from '@tillerly/ui/atoms/spinner';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { relative } from '@tillerly/ui/lib/format/format';
import { ANSWERING_LINE, answeringOf } from '../chat';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const StartedAgo = ({ startedAt }: { startedAt: string | null }) => {
  const { t } = useTranslation('plans');
  if (startedAt === null) {
    return null;
  }
  return (
    <span className="text-xs">{t('chat.answering.since', { when: relative(startedAt) })}</span>
  );
};

// What the turn is doing: waiting for what its blocked reason names, which needs the member — in
// the weight of what needs them (01-PRINCIPLES §3); or thinking, or about to start.
const AnsweringStatus = ({ run }: { run: PlanActiveRun }) => {
  const { t } = useTranslation('plans');
  const answering = answeringOf(run);
  if (answering.phase === 'waiting') {
    return (
      <span className="font-medium text-foreground">
        {t('chat.answering.waiting', { reason: answering.reason })}
      </span>
    );
  }
  return (
    <>
      <Spinner />
      {t(ANSWERING_LINE[answering.phase])}
      <StartedAgo startedAt={run.startedAt} />
    </>
  );
};

// The last bubble while a planner turn is active, with the way to its session's page. Nothing otherwise.
export const AnsweringBubble = ({ run }: { run: PlanActiveRun | null }) => {
  const { t } = useTranslation('plans');
  if (run === null) {
    return null;
  }
  return (
    <MessageScrollerItem messageId={`answering-${run.id}`}>
      <Message>
        <MessageContent>
          <Bubble variant="ghost">
            <BubbleContent className="flex flex-wrap items-center gap-2 text-muted-foreground">
              <AnsweringStatus run={run} />
              <Link to={inShownTenant(runPath(run.id))} className={linkClassName}>
                {t('chat.answering.liveLog')}
              </Link>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
};
