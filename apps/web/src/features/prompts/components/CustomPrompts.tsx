import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { actorNameOf, newPromptNameOf, promptsShownOf } from '../library';
import { SECTION_HEADING } from '../styles';
import { useCreateAndOpen } from '../use-create-prompt';
import { NewPromptDialog } from './NewPromptDialog';
import { PromptRow } from './PromptRow';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// No Custom prompt of the actor yet: its sessions run the Default prompt; the two ways to start one.
const NoCustomPrompt = ({ part }: { part: ActorPromptsView }) => {
  const { t } = useTranslation('prompts');
  const { create, createAndOpen } = useCreateAndOpen();
  const [blank, setBlank] = useState(false);
  return (
    <EmptyState
      action={
        <div className="flex flex-col items-center gap-2">
          <div className="flex gap-2">
            <BusyButton
              busy={create.isPending}
              onClick={() =>
                createAndOpen({
                  actorType: part.actorType,
                  name: newPromptNameOf(part.actorType, part.prompts),
                  from: { kind: 'default' },
                })
              }
            >
              {t('empty.fromDefault')}
            </BusyButton>
            <Button variant="outline" onClick={() => setBlank(true)}>
              {t('empty.blank')}
            </Button>
          </div>
          <ErrorNotice error={create.error} />
          <NewPromptDialog part={part} source="blank" open={blank} onOpenChange={setBlank} />
        </div>
      }
    >
      {t('empty.description', { actor: actorNameOf(part.actorType) })}
    </EmptyState>
  );
};

interface CustomPromptsProps {
  part: ActorPromptsView;
  promptId: string | null;
  // A row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// The member's Custom prompts of the actor, newest first, the one chosen marked (07-PROMPTS.md, Your
// Custom prompts); none yet, the empty state.
export const CustomPrompts = ({ part, promptId, onChoose }: CustomPromptsProps) => {
  const { t } = useTranslation('prompts');
  return (
    <section aria-labelledby="prompts-custom" className="flex flex-col gap-2">
      <h2 id="prompts-custom" className={SECTION_HEADING}>
        {t('custom.title')}
      </h2>
      <PromptRows part={part} promptId={promptId} onChoose={onChoose} />
    </section>
  );
};

const PromptRows = ({ part, promptId, onChoose }: CustomPromptsProps) => {
  if (part.prompts.length === 0) {
    return <NoCustomPrompt part={part} />;
  }
  return (
    <ul className="flex flex-col">
      {promptsShownOf(part.prompts).map((prompt) => (
        <PromptRow
          key={prompt.id}
          part={part}
          prompt={prompt}
          chosen={prompt.id === promptId}
          onChoose={onChoose}
        />
      ))}
    </ul>
  );
};
