import { HistoryIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { SaveState } from '@tillerly/ui/molecules/SaveState';
import { Trail } from '@tillerly/ui/molecules/Trail';
import { Page } from '@tillerly/ui/templates/Page';
import {
  activateOfferOf,
  activeMarkOf,
  draftStateWordOf,
  fitsTheBound,
  savedAtOf,
  trailOf,
} from '../studio';
import { headerActionOf } from '../history/history';
import type { SidePanelState } from '../use-side-panel';
import type { StudioState } from '../use-studio';
import type {
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { crumbsInShownTenant } from '@/lib/pages/tenant-paths';

interface HeaderProps {
  prompt: PromptView;
  part: ActorPromptsView;
  studio: StudioState;
  sidePanel: SidePanelState;
  // Activate, asked first: the version, and the button that asked, where the focus returns.
  onActivate: (version: PromptVersionSummary, from: HTMLElement) => void;
}

// Try again, beside a draft not saved: it also retries by itself at the next change.
const RetryDraft = ({ studio }: { studio: StudioState }) => {
  const { t } = useTranslation('prompts');
  if (studio.autosave.state !== 'failed') {
    return null;
  }
  return (
    <Button variant="link" size="sm" onClick={() => void studio.autosave.saveNow()}>
      {t('studio.draft.retry')}
    </Button>
  );
};

// Activate vN, beside Save version: the newest version, when it is not the one that runs.
const ActivateNewest = ({
  prompt,
  part,
  onActivate,
}: Pick<HeaderProps, 'prompt' | 'part' | 'onActivate'>) => {
  const { t } = useTranslation('prompts');
  const offer = activateOfferOf(prompt, part.active);
  if (offer === null) {
    return null;
  }
  return (
    <Button variant="outline" onClick={(event) => onActivate(offer, event.currentTarget)}>
      {t('studio.activate', { number: offer.number })}
    </Button>
  );
};

// The header's one primary action (D170, `headerActionOf`): Save version on the draft — not over the
// bound, not in a conflict —, with Activate vN beside it; Activate on a version read that does not
// run; nothing otherwise.
const PrimaryAction = ({ prompt, part, studio, onActivate }: Omit<HeaderProps, 'sidePanel'>) => {
  const { t } = useTranslation('prompts');
  const action = headerActionOf(prompt, part.active, studio.view, studio.reading);
  if (action.kind === 'none') {
    return null;
  }
  if (action.kind === 'activate') {
    return (
      <Button onClick={(event) => onActivate(action.version, event.currentTarget)}>
        {t('studio.activateVersion', { number: action.version.number })}
      </Button>
    );
  }
  return (
    <>
      <ActivateNewest prompt={prompt} part={part} onActivate={onActivate} />
      <Button
        disabled={!fitsTheBound(studio.text) || studio.autosave.state === 'conflict'}
        onClick={() => studio.setSavingVersion(true)}
      >
        {t('studio.saveVersion.open')}
      </Button>
    </>
  );
};

// History: the Version History opened beside the document, and closed again.
const HistoryButton = ({ sidePanel }: { sidePanel: SidePanelState }) => {
  const { t } = useTranslation('prompts');
  const open = sidePanel.open === 'history';
  return (
    <Button
      variant={open ? 'secondary' : 'ghost'}
      aria-pressed={open}
      onClick={() => sidePanel.toggle('history')}
    >
      <HistoryIcon />
      {t('studio.openHistory')}
    </Button>
  );
};

// The Studio's header (07-PROMPTS.md, The header): Prompts / Resolver / the prompt's name, whether a
// version of it runs, the draft's state; History and the one primary action on the right.
export const StudioHeader = ({ prompt, part, studio, sidePanel, onActivate }: HeaderProps) => (
  <Page
    title={
      <Trail crumbs={crumbsInShownTenant(trailOf(prompt.actorType, prompt.id))}>
        {prompt.name}
      </Trail>
    }
    actions={
      <>
        <span className="text-sm text-text-2">{activeMarkOf(prompt.id, part.active)}</span>
        <SaveState
          state={studio.autosave.state}
          label={draftStateWordOf(studio.autosave.state)}
          detail={savedAtOf(studio.autosave.savedAt)}
        />
        <RetryDraft studio={studio} />
        <HistoryButton sidePanel={sidePanel} />
        <PrimaryAction prompt={prompt} part={part} studio={studio} onActivate={onActivate} />
      </>
    }
  />
);
