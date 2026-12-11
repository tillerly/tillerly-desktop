import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { MarkdownPreview } from '@tillerly/ui/organisms/MarkdownPreview';
import { actorNameOf, newPromptNameOf, revisionLineOf } from '../library';
import { imageLabelOf } from '../studio/studio';
import { PROMPT_TEXT } from '../styles';
import { useCreateAndOpen } from '../use-create-prompt';
import { CoreInstructions } from './CoreInstructions';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The Default instructions as a document, or — Source — as the Markdown that is sent.
const DefaultInstructions = ({ text, source }: { text: string; source: boolean }) => {
  if (source) {
    return <pre className={PROMPT_TEXT}>{text}</pre>;
  }
  return <MarkdownPreview text={text} imageLabel={imageLabelOf} />;
};

// The Default prompt chosen (07-PROMPTS.md, Detail; D170): a document to read — its title, Customize
// default as the one primary action, the Core instructions as a quiet row, then the Default
// instructions rendered, their Markdown behind Source, and their revision.
export const DefaultPromptDetail = ({ part }: { part: ActorPromptsView }) => {
  const { t } = useTranslation('prompts');
  const { create, createAndOpen } = useCreateAndOpen();
  const [source, setSource] = useState(false);
  return (
    <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-6">
      <header className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold tracking-tight">
          {t('defaultDetail.title', { actor: actorNameOf(part.actorType) })}
        </h2>
        <div className="flex items-center gap-2">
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
            {t('defaultDetail.create')}
          </BusyButton>
          <Button
            variant={source ? 'secondary' : 'ghost'}
            aria-pressed={source}
            onClick={() => setSource(!source)}
          >
            {t('defaultDetail.source')}
          </Button>
        </div>
        <ErrorNotice error={create.error} />
      </header>
      <CoreInstructions text={part.default.core} />
      <section aria-label={t('defaultDetail.instructions')} className="flex flex-col gap-3">
        <DefaultInstructions text={part.default.instructions} source={source} />
        <p className="font-mono text-xs text-text-3">
          {revisionLineOf(part.default.instructionsRevision)}
        </p>
      </section>
    </div>
  );
};
