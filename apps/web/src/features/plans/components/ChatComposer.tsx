import type { QuestionAnswer } from '@tillerly/contracts/plans/plans.types';
import { useState, type KeyboardEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Kbd, KbdGroup } from '@tillerly/ui/atoms/kbd';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { NOTHING_INVALID } from '@tillerly/ui/lib/form/form';
import {
  composerHintOf,
  composerPlaceholderOf,
  draftAfterRefusal,
  isSendShortcut,
  sendLabelOf,
} from '../chat';
import { isEmptyMessage, MESSAGE_ISSUES, parseMessage } from '../form/message';
import { useSendPlanMessage } from '../queries';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';

// The keys that send, in their sentence.
const SHORTCUT_KEYS = { keys: <KbdGroup />, command: <Kbd />, enter: <Kbd /> };

// Beside Send: the recommendations picked while questions are open, else the keys that send.
const ComposerHint = ({ openCount }: { openCount: number }) => {
  const { t } = useTranslation('plans');
  if (composerHintOf(openCount) === 'preselected') {
    return <span className="text-xs text-text-3">{t('chat.preselected')}</span>;
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-text-3">
      <Trans t={t} i18nKey="chat.shortcut" components={SHORTCUT_KEYS} />
    </span>
  );
};

interface ChatComposerProps {
  planId: string;
  // The planner turn in progress: a message written meanwhile is read by the next one.
  answering: PlanActiveRun | null;
  // The answers picked for the open questions, sent with the message.
  answers: QuestionAnswer[];
  openCount: number;
  // The API took the message: the picks are cleared.
  onSent: () => void;
}

// The human's next message, under the reading column: what they write, and their answers to
// the planner's open questions, sent together with Send, or ⌘/Ctrl Enter. The text empties as it is
// sent, and comes back if the API refuses it; the answers picked stay until the API took them.
export const ChatComposer = ({
  planId,
  answering,
  answers,
  openCount,
  onSent,
}: ChatComposerProps) => {
  const { t } = useTranslation('plans');
  const send = useSendPlanMessage();
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(NOTHING_INVALID);

  const submit = () => {
    const result = parseMessage({ draft, answers });
    // A message on its way is not sent again by a second ⌘/Ctrl Enter.
    if (result === null || send.isPending) {
      return;
    }
    if (!result.ok) {
      setInvalid(result.invalid);
      return;
    }
    setInvalid(NOTHING_INVALID);
    setDraft('');
    send.mutate(
      { id: planId, body: result.body },
      {
        onSuccess: onSent,
        onError: () => setDraft((typed) => draftAfterRefusal({ sent: draft, typed })),
      },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isSendShortcut(event)) {
      event.preventDefault();
      submit();
    }
  };

  // The composer holds its refusal itself: what its field reads.
  const form = { invalid, issues: MESSAGE_ISSUES };

  return (
    <div className="mx-auto flex w-full max-w-reading flex-col gap-2 px-6 py-3">
      <SchemaField form={form} name="content">
        {(control) => (
          <BoundedTextarea
            id={control.id}
            name={control.name}
            rows={2}
            className="max-h-48"
            value={draft}
            aria-label={t('chat.label')}
            placeholder={t(composerPlaceholderOf(answering))}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <div className="flex items-center justify-between gap-2">
        <ComposerHint openCount={openCount} />
        <BusyButton
          busy={send.isPending}
          disabled={isEmptyMessage({ draft, answers })}
          onClick={submit}
        >
          {t(sendLabelOf(answers.length), { count: answers.length })}
        </BusyButton>
      </div>
      <ErrorNotice error={send.error} />
    </div>
  );
};
