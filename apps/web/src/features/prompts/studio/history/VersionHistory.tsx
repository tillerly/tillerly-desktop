import { LockIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DropdownMenuItem } from '@tillerly/ui/atoms/dropdown-menu';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { SAVE_STATE_GLYPH } from '@tillerly/ui/molecules/save-states';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { ACTIVE_BADGE, versionDescriptionOf } from '../../library';
import { useRevision, useVersion } from '../../queries';
import { newestVersionOf } from '../studio';
import type { StudioState } from '../use-studio';
import { AskedDialogs } from './AskedDialogs';
import { CompareChooser } from './CompareChooser';
import {
  defaultLineOf,
  draftLineOf,
  hasNoVersion,
  isActiveVersion,
  newestFirstOf,
  originLineOf,
  shownSideOf,
  sideNameOf,
  versionDayOf,
  versionPointOf,
  type HistorySide,
} from './history';
import { moveRowFocus } from './history-keys';
import { HistoryRow } from './HistoryRow';
import { SideMenu } from './SideMenu';
import { useAsked } from './use-asked';
import { VersionMenu } from './VersionMenu';
import type {
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface VersionHistoryProps {
  prompt: PromptView;
  part: ActorPromptsView;
  studio: StudioState;
}

const Lock = () => <LockIcon aria-hidden className="size-3 shrink-0 text-text-3" />;

// The draft: when it changed, and whether it differs from the newest version (read once, never
// changes), its state's glyph.
const DraftRow = ({
  prompt,
  studio,
  shown,
}: Omit<VersionHistoryProps, 'part'> & { shown: boolean }) => {
  const newest = newestVersionOf(prompt);
  const newestRead = useVersion(prompt.id, newest?.number ?? null);
  return (
    <HistoryRow
      title={sideNameOf('draft')}
      point="draft"
      line={draftLineOf(studio.autosave.savedAt, newest, newestRead.data?.text, studio.text)}
      mark={<StatusGlyph state={SAVE_STATE_GLYPH[studio.autosave.state]} />}
      shown={shown}
      onOpen={() => studio.openSide('draft')}
    />
  );
};

// A prompt with no version yet: when one will appear, where the versions will be.
const NoVersionYet = ({ prompt }: { prompt: PromptView }) => {
  const { t } = useTranslation('prompts');
  if (!hasNoVersion(prompt)) {
    return null;
  }
  return <li className="py-2 pr-4 pl-9 text-xs text-text-3">{t('studio.history.noVersion')}</li>;
};

const ActiveMark = ({ active }: { active: boolean }) => {
  if (!active) {
    return null;
  }
  return <LabelledBadge ns="prompts" badge={ACTIVE_BADGE} />;
};

// Compare with the draft: the one item of a Default instructions' row.
const CompareWithDraft = ({ studio, side }: { studio: StudioState; side: HistorySide }) => {
  const { t } = useTranslation('prompts');
  return (
    <SideMenu name={sideNameOf(side)}>
      <DropdownMenuItem onSelect={() => studio.openCompare({ first: side, second: 'draft' })}>
        {t('studio.history.compareWithDraft')}
      </DropdownMenuItem>
    </SideMenu>
  );
};

// The Default instructions the prompt started from: absent for a prompt made blank or from a version.
const OriginRow = ({
  prompt,
  studio,
  shownSide,
}: Omit<VersionHistoryProps, 'part'> & { shownSide: HistorySide }) => {
  const revision = useRevision(prompt.originRevision);
  if (prompt.originRevision === null) {
    return null;
  }
  return (
    <HistoryRow
      title={sideNameOf('origin')}
      point="locked"
      line={originLineOf(prompt.originRevision, revision.data?.firstSeenAt)}
      mark={<Lock />}
      shown={shownSide === 'origin'}
      onOpen={() => studio.openSide('origin')}
      menu={<CompareWithDraft studio={studio} side="origin" />}
    />
  );
};

// The Version History (07-PROMPTS.md, Version History): the draft first, the versions newest
// first, the Default instructions the prompt started from, the current ones; ↑ and ↓ move between
// them, ↵ opens one; its foot compares any two.
export const VersionHistory = ({ prompt, part, studio }: VersionHistoryProps) => {
  const { t } = useTranslation('prompts');
  const asked = useAsked();
  const shownSide = shownSideOf(studio.reading, studio.compare);
  const versionRow = (version: PromptVersionSummary) => (
    <HistoryRow
      key={version.id}
      title={sideNameOf(version.number)}
      point={versionPointOf(version, part.active)}
      line={versionDescriptionOf(version)}
      meta={versionDayOf(version)}
      mark={<ActiveMark active={isActiveVersion(version, part.active)} />}
      shown={shownSide === version.number}
      onOpen={() => studio.openSide(version.number)}
      menu={
        <VersionMenu prompt={prompt} part={part} studio={studio} version={version} asked={asked} />
      }
    />
  );
  return (
    <aside aria-label={t('studio.versions')} className="flex h-full min-h-0 flex-col border-l">
      <h2 className="px-4 pt-3 pb-2 text-sm font-semibold">{t('studio.versions')}</h2>
      <ul
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pb-2"
        onKeyDown={moveRowFocus}
      >
        <DraftRow prompt={prompt} studio={studio} shown={shownSide === 'draft'} />
        <NoVersionYet prompt={prompt} />
        {newestFirstOf(prompt).map(versionRow)}
        <OriginRow prompt={prompt} studio={studio} shownSide={shownSide} />
        <HistoryRow
          title={sideNameOf('default')}
          point="locked"
          line={defaultLineOf(prompt, part)}
          mark={<Lock />}
          shown={shownSide === 'default'}
          onOpen={() => studio.openSide('default')}
          menu={<CompareWithDraft studio={studio} side="default" />}
        />
      </ul>
      <div className="border-t p-3">
        <CompareChooser prompt={prompt} studio={studio} />
      </div>
      <AskedDialogs prompt={prompt} part={part} studio={studio} asked={asked} />
    </aside>
  );
};
