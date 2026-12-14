import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useSearchParams } from 'react-router';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { Page } from '@tillerly/ui/templates/Page';
import { LibraryPanes } from './components/LibraryPanes';
import { LibraryPending } from './components/LibraryPending';
import { actorNameOf } from './library';
import { PROMPT_PARAM } from '@/lib/pages/paths/prompts';
import { useLibrary } from './queries';

interface PromptLibraryProps {
  actor: ActorType;
}

// The Prompt Library of an actor (07-PROMPTS.md §1): which prompt its sessions run, the member's
// Custom prompts of it, and its Default prompt, the one chosen beside them. Until the library is first
// read — or when that failed — the page says so under the actor's name. The Custom prompt chosen in the
// detail pane is the URL's (?prompt=); none: the Default prompt.
export const PromptLibrary = ({ actor }: PromptLibraryProps) => {
  const library = useLibrary();
  const promptId = useSearchParams()[0].get(PROMPT_PARAM);
  if (library.data === undefined) {
    return (
      <Page title={actorNameOf(actor)}>
        <LibraryPending library={library} />
      </Page>
    );
  }
  return (
    <PanesAsync query={library}>
      {(view) => <LibraryPanes library={view} actor={actor} promptId={promptId} />}
    </PanesAsync>
  );
};
