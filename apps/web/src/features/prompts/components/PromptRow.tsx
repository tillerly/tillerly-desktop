import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { ACTIVE_BADGE, duplicateNameOf, isActivePrompt, promptLineOf } from '../library';
import { libraryPromptPath, promptsActorPath } from '@/lib/pages/paths/prompts';
import { useArchivePrompt } from '../queries';
import { LIBRARY_ROW, ROW_LINE, ROW_LINK, ROW_META } from '../styles';
import { useCreateAndOpen } from '../use-create-prompt';
import { PromptRowMenu } from './PromptRowMenu';
import { RenameField } from './RenameField';
import type {
  ActorPromptsView,
  PromptSummary,
  PromptVersionSummary,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// A first version's prompt, migrated: the member's turn to review it (07-PROMPTS.md, the migrated
// notice).
const ReviewMark = ({ prompt }: { prompt: PromptSummary }) => {
  const { t } = useTranslation('prompts');
  if (!prompt.fromFirstVersion) {
    return null;
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-text-2">
      <StatusGlyph state="needs-you" />
      {t('custom.review')}
    </span>
  );
};

const ActiveMark = ({ active }: { active: boolean }) => {
  if (!active) {
    return null;
  }
  return <LabelledBadge ns="prompts" badge={ACTIVE_BADGE} />;
};

interface RowBodyProps {
  part: ActorPromptsView;
  prompt: PromptSummary;
  chosen: boolean;
  renaming: boolean;
  onChoose: () => void;
  onRenamed: () => void;
}

// Its name and its line, a link that chooses it; its name an input while it is renamed.
const RowBody = ({ part, prompt, chosen, renaming, onChoose, onRenamed }: RowBodyProps) => {
  if (renaming) {
    return <RenameField prompt={prompt} onDone={onRenamed} />;
  }
  return (
    <Link
      to={inShownTenant(libraryPromptPath(part.actorType, prompt.id))}
      onClick={onChoose}
      aria-current={chosen ? 'page' : undefined}
      className={ROW_LINK}
    >
      <span className="truncate font-medium">{prompt.name}</span>
      <span className={ROW_META}>{promptLineOf(prompt)}</span>
      <ReviewMark prompt={prompt} />
    </Link>
  );
};

interface PromptRowProps {
  part: ActorPromptsView;
  prompt: PromptSummary;
  chosen: boolean;
  onChoose: () => void;
}

// One Custom prompt of the Library (07-PROMPTS.md, Your Custom prompts): its name, its latest
// version and when its draft changed, the Active mark, its ⋯ menu. The row owns its writes, and says
// beside it what refused them.
export const PromptRow = ({ part, prompt, chosen, onChoose }: PromptRowProps) => {
  const [renaming, setRenaming] = useState(false);
  const navigate = useNavigate();
  const archive = useArchivePrompt();
  const { create, createAndOpen } = useCreateAndOpen();
  const active = isActivePrompt(prompt.id, part.active);
  const duplicate = (version: PromptVersionSummary) =>
    createAndOpen({
      actorType: part.actorType,
      name: duplicateNameOf(prompt.name),
      from: { kind: 'version', versionId: version.id },
    });
  // An archived prompt chosen leaves the URL for the Default prompt. Through `mutateAsync`, not
  // `mutate`'s `onSuccess`: the library read again drops this row before the write is done, and an
  // unmounted row's `onSuccess` never runs. A refusal is said beside the row (`archive.error`).
  const archiveIt = () => {
    void archive.mutateAsync(prompt.id).then(
      () => {
        if (chosen) {
          void navigate(inShownTenant(promptsActorPath(part.actorType)));
        }
      },
      () => undefined,
    );
  };
  return (
    <li aria-label={prompt.name} className={cn(LIBRARY_ROW, chosen && SELECTED_ROW)}>
      <div className={ROW_LINE}>
        <RowBody
          part={part}
          prompt={prompt}
          chosen={chosen}
          renaming={renaming}
          onChoose={onChoose}
          onRenamed={() => setRenaming(false)}
        />
        <ActiveMark active={active} />
        <PromptRowMenu
          part={part}
          prompt={prompt}
          active={active}
          onRename={() => setRenaming(true)}
          onDuplicate={duplicate}
          onArchive={archiveIt}
        />
      </div>
      <ErrorNotice error={archive.error} />
      <ErrorNotice error={create.error} />
    </li>
  );
};
