import type { UseQueryResult } from '@tanstack/react-query';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { latestVersionOf } from '../library';
import { promptPath } from '@/lib/pages/paths/prompts';
import { usePrompt } from '../queries';
import { ActivateChoices } from './ActivateChoices';
import { ActivateConfirm } from './ActivateConfirm';
import type {
  ActorPromptsView,
  PromptSummary,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

type PromptRead = UseQueryResult<PromptView>;

// Until its versions are read, what needs them waits.
const Reading = () => {
  const { t } = useTranslation('prompts');
  return <DropdownMenuItem disabled>{t('menu.reading')}</DropdownMenuItem>;
};

// Duplicate starts from its latest version: a prompt with none has no Duplicate.
const DuplicateItem = ({
  read,
  onDuplicate,
}: {
  read: PromptRead;
  onDuplicate: (version: PromptVersionSummary) => void;
}) => {
  const { t } = useTranslation('prompts');
  if (read.data === undefined) {
    return <Reading />;
  }
  const latest = latestVersionOf(read.data);
  if (latest === null) {
    return null;
  }
  return (
    <DropdownMenuItem onSelect={() => onDuplicate(latest)}>{t('menu.duplicate')}</DropdownMenuItem>
  );
};

const ActivateItems = ({
  read,
  part,
  onChoose,
}: {
  read: PromptRead;
  part: ActorPromptsView;
  onChoose: (version: PromptVersionSummary) => void;
}) => {
  if (read.data === undefined) {
    return <Reading />;
  }
  return <ActivateChoices prompt={read.data} active={part.active} onChoose={onChoose} />;
};

// Archive, last and quiet; on the prompt that runs, refused before it is asked, with its reason.
const ArchiveItem = ({ active, onArchive }: { active: boolean; onArchive: () => void }) => {
  const { t } = useTranslation('prompts');
  if (active) {
    return (
      <DropdownMenuItem disabled className="flex-col items-start gap-0.5">
        {t('menu.archive')}
        <span className="text-xs">{t('menu.archiveActive')}</span>
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuItem variant="destructive" onSelect={onArchive}>
      {t('menu.archive')}
    </DropdownMenuItem>
  );
};

interface PromptRowMenuProps {
  part: ActorPromptsView;
  prompt: PromptSummary;
  // It holds the version that runs.
  active: boolean;
  onRename: () => void;
  onDuplicate: (version: PromptVersionSummary) => void;
  onArchive: () => void;
}

// The ⋯ of a Custom prompt's row (07-PROMPTS.md, Row menu): Open in the Studio, Duplicate, Rename,
// Activate…, Archive.
// Its versions are read when it opens; Archive and Activate are asked first.
export const PromptRowMenu = ({
  part,
  prompt,
  active,
  onRename,
  onDuplicate,
  onArchive,
}: PromptRowMenuProps) => {
  const { t } = useTranslation('prompts');
  const [open, setOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [activating, setActivating] = useState<PromptVersionSummary | null>(null);
  // Rename moves the focus to the name's input, not back to the menu's button.
  const renaming = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const read = usePrompt(prompt.id, open);
  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon-sm"
            aria-label={t('custom.actions', { name: prompt.name })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-52"
          onCloseAutoFocus={(event) => {
            if (renaming.current) {
              event.preventDefault();
              renaming.current = false;
            }
          }}
        >
          <DropdownMenuItem asChild>
            <Link to={inShownTenant(promptPath(part.actorType, prompt.id))}>
              {t('menu.openStudio')}
            </Link>
          </DropdownMenuItem>
          <DuplicateItem read={read} onDuplicate={onDuplicate} />
          <DropdownMenuItem
            onSelect={() => {
              renaming.current = true;
              onRename();
            }}
          >
            {t('menu.rename')}
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{t('menu.activate')}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-52">
              <ActivateItems read={read} part={part} onChoose={setActivating} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <ArchiveItem active={active} onArchive={() => setArchiving(true)} />
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={archiving}
        onOpenChange={setArchiving}
        returnFocusTo={trigger}
        title={t('archive.title', { name: prompt.name })}
        description={t('archive.description')}
        confirmLabel={t('archive.confirm')}
        destructive
        onConfirm={onArchive}
      />
      <ActivateConfirm
        part={part}
        name={prompt.name}
        version={activating}
        onClose={() => setActivating(null)}
        returnFocusTo={trigger}
      />
    </>
  );
};
