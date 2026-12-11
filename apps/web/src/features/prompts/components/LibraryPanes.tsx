import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { DetailPanes, READING_DETAIL, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { actorNameOf, actorPromptsOf, chosenPromptOf, promptCountOf } from '../library';
import { CustomPrompts } from './CustomPrompts';
import { DefaultPromptDetail } from './DefaultPromptDetail';
import { DefaultPromptRow } from './DefaultPromptRow';
import { NewPromptMenu } from './NewPromptMenu';
import { PromptDetail } from './PromptDetail';
import { RunsNow } from './RunsNow';
import type {
  ActorPromptsView,
  PromptLibraryView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The sizes the member gave the panes of the Library, kept in the browser (D143).
const PANES_ID = 'prompt-library';

const DetailsButton = ({ wide, onOpen }: { wide: boolean; onOpen: () => void }) => {
  const { t } = useTranslation('prompts');
  if (wide) {
    return null;
  }
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('page.details')}
    </Button>
  );
};

interface ChosenProps {
  part: ActorPromptsView;
  promptId: string | null;
}

// The detail pane: the Custom prompt of the URL, else the actor's Default prompt.
const Chosen = ({ part, promptId }: ChosenProps) => {
  if (promptId === null) {
    return <DefaultPromptDetail part={part} />;
  }
  return <PromptDetail key={promptId} part={part} promptId={promptId} />;
};

interface LibraryPanesProps {
  library: PromptLibraryView;
  actor: ActorType;
  promptId: string | null;
}

// The Library's main pane — what runs now, the member's Custom prompts, the Default prompt last — and
// the prompt chosen beside it, a sheet on a narrow window.
export const LibraryPanes = ({ library, actor, promptId }: LibraryPanesProps) => {
  const { t } = useTranslation('prompts');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const part = actorPromptsOf(library, actor);
  if (part === null) {
    return null;
  }
  // Choosing a row opens its sheet on a narrow window only.
  const choose = () => setDetailsOpen(!wide);
  const chosen = chosenPromptOf(part, promptId);
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('page.detail')}
      proportions={READING_DETAIL}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={<Chosen part={part} promptId={chosen} />}
      main={
        <div className="h-full overflow-y-auto">
          <Page
            title={actorNameOf(actor)}
            actions={
              <>
                <span className="text-sm text-text-3">{promptCountOf(part.prompts)}</span>
                <NewPromptMenu part={part} />
                <DetailsButton wide={wide} onOpen={() => setDetailsOpen(true)} />
              </>
            }
          >
            <RunsNow part={part} />
            <CustomPrompts part={part} promptId={chosen} onChoose={choose} />
            <DefaultPromptRow actor={actor} chosen={chosen === null} onChoose={choose} />
          </Page>
        </div>
      }
    />
  );
};
