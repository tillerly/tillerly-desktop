import { LockIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Async } from '@tillerly/ui/organisms/Async';
import { CodeEditor } from '@tillerly/ui/organisms/CodeEditor';
import { readOnlyExtensionsOf } from '@tillerly/ui/organisms/editor-extensions';
import { placeholderSpecOf } from '../placeholders';
import { AskedDialogs } from '../history/AskedDialogs';
import {
  readingBandOf,
  restoreLabelOf,
  sideValueOf,
  versionOfSide,
  type HistorySide,
} from '../history/history';
import { closeOnEscape } from '../history/panel';
import { useAsked } from '../history/use-asked';
import { useSideText } from '../history/use-side-text';
import { readingCommandsOf, type StudioState } from '../use-studio';
import { StudioBody } from './StudioBody';
import type {
  ActorPromptsView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface VersionViewProps {
  prompt: PromptView;
  part: ActorPromptsView;
  studio: StudioState;
}

type ReadingProps = VersionViewProps & { side: HistorySide };

// Restore as the next version, on a version of a prompt that still changes (07-PROMPTS.md, A version
// opened); none on the Default instructions or an archived prompt. Activate is the header's one
// primary action on a version read (D170).
const BandActions = ({ prompt, part, studio, side }: ReadingProps) => {
  const asked = useAsked();
  const version = versionOfSide(prompt, side);
  if (version === null || prompt.archived) {
    return null;
  }
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={(event) => asked.restore(version, event.currentTarget)}
      >
        {restoreLabelOf(prompt)}
      </Button>
      <AskedDialogs prompt={prompt} part={part} studio={studio} asked={asked} />
    </>
  );
};

// What is read, over its text: the lock, what it is, its actions, and Back to the draft.
const ReadingBand = ({ prompt, part, studio, side }: ReadingProps) => {
  const { t } = useTranslation('prompts');
  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-muted px-3 py-2 text-sm">
      <LockIcon aria-hidden className="size-3.5 text-text-3" />
      <span>{readingBandOf(prompt, side)}</span>
      <span className="ml-auto flex items-center gap-2">
        <BandActions prompt={prompt} part={part} studio={studio} side={side} />
        <Button size="sm" onClick={studio.closeVersion}>
          {t('studio.version.back')}
        </Button>
      </span>
    </div>
  );
};

// A text read: a version, or the Default instructions the prompt started from, or the current ones —
// in the mode chosen, in an editor of its own, never the draft's.
const Reading = ({ prompt, part, studio, side }: ReadingProps) => {
  const text = useSideText({ prompt, part, draftText: studio.text }, side);
  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => closeOnEscape(event, studio.closeVersion)}
    >
      <ReadingBand prompt={prompt} part={part} studio={studio} side={side} />
      <Async query={text}>
        {(read) => (
          <StudioBody
            mode={studio.mode}
            text={read}
            part={part}
            readOnly
            commands={readingCommandsOf(studio.chooseMode)}
            // A text read takes no block: no section of it is chosen.
            onChoose={() => undefined}
            editor={
              <CodeEditor
                key={sideValueOf(side)}
                initialText={read}
                extensions={readOnlyExtensionsOf(read, placeholderSpecOf(studio.known))}
                label={readingBandOf(prompt, side)}
                onView={() => undefined}
              />
            }
          />
        )}
      </Async>
    </div>
  );
};

// What the URL opens read-only (?version=: a version — from the history, or a session's Prompt fact —,
// `origin` or `default`), over the draft, which stays as it is: Back to the draft, or Esc, closes it
// (07-PROMPTS.md, A version opened).
export const VersionView = ({ prompt, part, studio }: VersionViewProps) => {
  if (studio.view !== 'reading' || studio.reading === null) {
    return null;
  }
  return <Reading prompt={prompt} part={part} studio={studio} side={studio.reading} />;
};
