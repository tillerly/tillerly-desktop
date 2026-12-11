import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { cn } from '@tillerly/ui/lib/utils';
import { LeaveChangesDialog } from '@tillerly/ui/molecules/LeaveChangesDialog';
import { CodeEditor } from '@tillerly/ui/organisms/CodeEditor';
import { WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { ActivateConfirm } from '../../components/ActivateConfirm';
import { MigratedNotice } from '../../components/MigratedNotice';
import { BlockLibrary } from '../blocks/BlockLibrary';
import { useBlockInsertion } from '../blocks/use-block-insertion';
import { CompareView } from '../history/CompareView';
import { VersionHistory } from '../history/VersionHistory';
import { shownClassOf, showsMigratedNotice } from '../studio';
import type { SidePanel } from '../side-panel';
import { useSidePanel } from '../use-side-panel';
import { useStudio } from '../use-studio';
import { ArchivedBand } from './ArchivedBand';
import { ConflictBanner } from './ConflictBanner';
import { SaveVersionDialog } from './SaveVersionDialog';
import { StatusLine } from './StatusLine';
import { StudioBody } from './StudioBody';
import { StudioFrame } from './StudioFrame';
import { StudioHeader } from './StudioHeader';
import { StudioToolbar } from './StudioToolbar';
import { VersionView } from './VersionView';
import type {
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface StudioProps {
  prompt: PromptView;
  part: ActorPromptsView;
  // The prompt read again: the saved draft, after a conflict.
  reread: () => Promise<{ data?: PromptView }>;
}

// The Prompt Studio on a Custom prompt (07-PROMPTS.md §2): its header, then the document, and
// beside it the one panel opened on demand — the Block Library or the Version History. The draft's
// editor stays mounted while a text is read or two are compared, so that what was typed is never
// lost.
export const Studio = ({ prompt, part, reread }: StudioProps) => {
  const { t } = useTranslation('prompts');
  const studio = useStudio(prompt, part, reread);
  const insertion = useBlockInsertion(studio);
  const [activating, setActivating] = useState<PromptVersionSummary | null>(null);
  // The button that asked to activate, where the focus returns; none when a toast asked.
  const activateOpener = useRef<HTMLElement | null>(null);
  const askToActivate = (version: PromptVersionSummary, from: HTMLElement | null) => {
    activateOpener.current = from;
    setActivating(version);
  };
  const wide = useMediaQuery(WIDE_PANES);
  const sidePanel = useSidePanel({ wide, shown: useLocation().search });
  const sides: Record<SidePanel, ReactNode> = {
    blocks: <BlockLibrary part={part} insertion={insertion} />,
    history: <VersionHistory prompt={prompt} part={part} studio={studio} />,
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StudioHeader
        prompt={prompt}
        part={part}
        studio={studio}
        sidePanel={sidePanel}
        onActivate={askToActivate}
      />
      <StudioFrame wide={wide} sidePanel={sidePanel} sideOf={(panel) => sides[panel]}>
        <section aria-label={t('studio.editor')} className="flex h-full min-h-0 flex-col">
          <StudioToolbar
            studio={studio}
            reading={studio.view !== 'draft'}
            blocksOpen={sidePanel.open === 'blocks'}
            onToggleBlocks={() => sidePanel.toggle('blocks')}
          />
          <div className="flex flex-col gap-2 empty:hidden">
            <ArchivedBand prompt={prompt} />
            <ConflictBanner studio={studio} />
            <MigratedNotice fromFirstVersion={showsMigratedNotice(prompt)} />
          </div>
          <div
            className={cn('flex min-h-0 flex-1 flex-col', shownClassOf(studio.view === 'draft'))}
          >
            <StudioBody
              mode={studio.mode}
              text={studio.text}
              part={part}
              readOnly={!studio.editable}
              commands={studio.commands}
              onChoose={insertion.choose}
              editor={
                <CodeEditor
                  initialText={prompt.draft.text}
                  extensions={studio.extensions}
                  label={t('studio.text', { name: prompt.name })}
                  onView={studio.onView}
                />
              }
            />
            <StatusLine text={studio.text} cursor={studio.cursor} known={studio.known} />
          </div>
          <VersionView prompt={prompt} part={part} studio={studio} />
          <CompareView prompt={prompt} part={part} studio={studio} />
        </section>
      </StudioFrame>
      <SaveVersionDialog
        prompt={prompt}
        studio={studio}
        onActivate={(version) => askToActivate(version, null)}
      />
      <ActivateConfirm
        part={part}
        name={prompt.name}
        version={activating}
        onClose={() => setActivating(null)}
        returnFocusTo={activateOpener}
      />
      <LeaveChangesDialog
        asking={studio.leave.asking}
        words={{
          title: t('studio.leave.title'),
          description: t('studio.leave.description'),
          confirmLabel: t('studio.leave.discard'),
          keepLabel: t('studio.leave.keep'),
        }}
        onStay={studio.leave.stay}
        onLeave={studio.leave.leave}
      />
    </div>
  );
};
