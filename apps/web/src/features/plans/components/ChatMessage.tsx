import type { PlanMessageView } from '@tillerly/contracts/plans/plans.types';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { runPath } from '@/lib/pages/paths/runs';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { dateTime } from '@tillerly/ui/lib/format/format';
import { cn } from '@tillerly/ui/lib/utils';
import { messageTextOf, sessionOf, speakerOf } from '../chat';
import { Markdown } from './Markdown';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface ChatMessageProps {
  message: PlanMessageView;
  // The plan's owner, and whether the viewer is: a colleague reads the owner's name, not "You".
  owner: OwnerView;
  mine: boolean;
  // The first message, the brief: who its byline names (briefByOf); null for any other.
  briefBy: string | null;
}

// Who wrote a message and when — the brief named as such —; for an answer or a message of the
// dashboard, the session that wrote it.
const Byline = ({ message, owner, mine, briefBy }: ChatMessageProps) => {
  const { t } = useTranslation('plans');
  const session = sessionOf(message);
  if (briefBy !== null) {
    return <>{t('chat.headerBrief', { speaker: briefBy })}</>;
  }
  const values = { speaker: speakerOf(message, owner, mine), at: dateTime(message.createdAt) };
  if (session === null) {
    return <>{t('chat.header', values)}</>;
  }
  return (
    <Trans
      t={t}
      i18nKey="chat.headerWithSession"
      values={values}
      components={{
        session: (
          <Link to={inShownTenant(runPath(session))} className={cn(linkClassName, 'ml-1')} />
        ),
      }}
    />
  );
};

// One message of the conversation, in the reading column: its byline, then its text.
export const ChatMessage = (props: ChatMessageProps) => (
  <article className="flex flex-col gap-1.5">
    <p className="text-xs text-text-3">
      <Byline
        message={props.message}
        owner={props.owner}
        mine={props.mine}
        briefBy={props.briefBy}
      />
    </p>
    <div className="text-lg leading-relaxed">
      <Markdown text={messageTextOf(props.message, props.owner, props.mine)} />
    </div>
  </article>
);
