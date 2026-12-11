import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { DropdownMenuItem, DropdownMenuSeparator } from '@tillerly/ui/atoms/dropdown-menu';
import type { StudioState } from '../use-studio';
import { comparesWithActive, isActiveVersion, restoreLabelOf, sideNameOf } from './history';
import { SideMenu } from './SideMenu';
import type { Asked } from './use-asked';
import type {
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface VersionMenuProps {
  prompt: PromptView;
  part: ActorPromptsView;
  studio: StudioState;
  version: PromptVersionSummary;
  asked: Asked;
}

// Compare with the active version: when another version runs.
const CompareWithActive = ({
  part,
  studio,
  version,
}: Omit<VersionMenuProps, 'prompt' | 'asked'>) => {
  const { t } = useTranslation('prompts');
  if (!comparesWithActive(version, part.active)) {
    return null;
  }
  return (
    <DropdownMenuItem
      onSelect={() => studio.openCompare({ first: version.number, second: 'active' })}
    >
      {t('studio.history.compareWithActive')}
    </DropdownMenuItem>
  );
};

// Activate: not on the version that runs.
const ActivateItem = ({
  part,
  version,
  onActivate,
}: {
  part: ActorPromptsView;
  version: PromptVersionSummary;
  onActivate: () => void;
}) => {
  const { t } = useTranslation('prompts');
  if (isActiveVersion(version, part.active)) {
    return null;
  }
  return <DropdownMenuItem onSelect={onActivate}>{t('studio.history.activate')}</DropdownMenuItem>;
};

// Restore and Activate change the prompt: none for an archived one, read-only.
const WriteItems = ({
  prompt,
  part,
  version,
  asked,
  opener,
}: Omit<VersionMenuProps, 'studio'> & { opener: () => HTMLElement | null }) => {
  if (prompt.archived) {
    return null;
  }
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => asked.restore(version, opener())}>
        {restoreLabelOf(prompt)}
      </DropdownMenuItem>
      <ActivateItem
        part={part}
        version={version}
        onActivate={() => asked.activate(version, opener())}
      />
    </>
  );
};

// A version's ⋯ (07-PROMPTS.md, Version History): Compare with the draft, with the active version,
// Restore as the next version, Activate — the last two asked first.
export const VersionMenu = ({ prompt, part, studio, version, asked }: VersionMenuProps) => {
  const { t } = useTranslation('prompts');
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <SideMenu name={sideNameOf(version.number)} trigger={trigger}>
      <DropdownMenuItem
        onSelect={() => studio.openCompare({ first: version.number, second: 'draft' })}
      >
        {t('studio.history.compareWithDraft')}
      </DropdownMenuItem>
      <CompareWithActive part={part} studio={studio} version={version} />
      <WriteItems
        prompt={prompt}
        part={part}
        version={version}
        asked={asked}
        opener={() => trigger.current}
      />
    </SideMenu>
  );
};
