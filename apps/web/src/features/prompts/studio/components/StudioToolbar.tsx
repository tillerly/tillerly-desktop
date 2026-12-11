import {
  BracesIcon,
  PlusIcon,
  Redo2Icon,
  SearchIcon,
  Undo2Icon,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { meaningOf } from '../placeholders';
import { modeOf, modeOptionsOf } from '../studio';
import type { StudioState } from '../use-studio';

interface ToolProps {
  label: string;
  icon: LucideIcon;
  disabled: boolean;
  onClick: () => void;
}

// One of the editor's tools: an icon, named for assistive technology and on hover.
const Tool = ({ label, icon: Icon, disabled, onClick }: ToolProps) => (
  <Button
    variant="ghost"
    size="icon-sm"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={onClick}
  >
    <Icon />
  </Button>
);

// Placeholders: the actor's, each with its meaning; choosing one writes it at the cursor.
const PlaceholdersMenu = ({ studio, disabled }: { studio: StudioState; disabled: boolean }) => {
  const { t } = useTranslation('prompts');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button variant="ghost" size="sm">
          <BracesIcon />
          {t('studio.toolbar.placeholders')}
        </Button>
      </DropdownMenuTrigger>
      {/* As wide as its longest line, up to a reading width: the menu's own width is its trigger's,
          too narrow for a placeholder's name and its meaning. */}
      <DropdownMenuContent align="end" className="max-h-80 w-max max-w-sm overflow-y-auto">
        {studio.known.names.map((name) => (
          <DropdownMenuItem
            key={name}
            className="flex flex-col items-start gap-0"
            onSelect={() => studio.commands.insertPlaceholder(name)}
          >
            <span className="font-mono text-xs">{`{{${name}}}`}</span>
            <span className="text-xs text-text-3">{meaningOf(name)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

interface StudioToolbarProps {
  studio: StudioState;
  // A text read or two compared: nothing to edit.
  reading: boolean;
  // The Block Library is the side panel open.
  blocksOpen: boolean;
  onToggleBlocks: () => void;
}

// The editor's toolbar (07-PROMPTS.md, The toolbar): the mode, then the placeholders, undo, redo,
// search, and Add blocks, which opens the Block Library beside the document — and always closes it,
// even on a text that takes no block. It wraps on a narrow
// editor: no tool is ever cut. A text read, a comparison, or an archived prompt has nothing to edit.
export const StudioToolbar = ({
  studio,
  reading,
  blocksOpen,
  onToggleBlocks,
}: StudioToolbarProps) => {
  const { t } = useTranslation('prompts');
  const fixed = reading || !studio.editable;
  return (
    <div
      role="toolbar"
      aria-label={t('studio.toolbar.label')}
      className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-1"
    >
      <Segmented
        label={t('studio.modes.label')}
        size="sm"
        options={modeOptionsOf()}
        value={studio.mode}
        onChange={(value) => studio.chooseMode(modeOf(value))}
      />
      <span className="ml-auto flex items-center gap-1">
        <PlaceholdersMenu studio={studio} disabled={fixed} />
        <Tool
          label={t('studio.toolbar.undo')}
          icon={Undo2Icon}
          disabled={fixed}
          onClick={studio.commands.undo}
        />
        <Tool
          label={t('studio.toolbar.redo')}
          icon={Redo2Icon}
          disabled={fixed}
          onClick={studio.commands.redo}
        />
        <Tool
          label={t('studio.toolbar.search')}
          icon={SearchIcon}
          disabled={reading}
          onClick={studio.commands.search}
        />
        <Button
          variant={blocksOpen ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={blocksOpen}
          disabled={fixed && !blocksOpen}
          onClick={onToggleBlocks}
        >
          <PlusIcon />
          {t('studio.toolbar.addBlocks')}
        </Button>
      </span>
    </div>
  );
};
