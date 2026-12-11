import { GripVerticalIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@tillerly/ui/lib/utils';
import { Button } from '@tillerly/ui/atoms/button';
import { BlockMenu } from './BlockMenu';
import { startBlockDrag } from '@tillerly/ui/organisms/block-insertion';
import { foldsText, shownTextOf } from './blocks';
import type { BlockInsertion } from './use-block-insertion';
import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';

// Show all, or Show less, when the text is longer than its first lines.
const WholeText = ({
  folds,
  whole,
  onToggle,
}: {
  folds: boolean;
  whole: boolean;
  onToggle: () => void;
}) => {
  const { t } = useTranslation('prompts');
  if (!folds) {
    return null;
  }
  return (
    <Button variant="link" size="xs" className="h-auto px-0" onClick={onToggle}>
      {whole ? t('studio.blockLibrary.showLess') : t('studio.blockLibrary.showAll')}
    </Button>
  );
};

// The block chosen: its text under its row, read-only, its first eight lines until Show all.
const BlockText = ({ shown, text }: { shown: boolean; text: string }) => {
  const [whole, setWhole] = useState(false);
  if (!shown) {
    return null;
  }
  return (
    <div className="mb-1 ml-6 flex flex-col items-start gap-1">
      <pre className="w-full overflow-x-auto rounded-md bg-muted p-2 font-mono text-xs whitespace-pre-wrap">
        {shownTextOf(text, whole)}
      </pre>
      <WholeText folds={foldsText(text)} whole={whole} onToggle={() => setWhole(!whole)} />
    </div>
  );
};

interface BlockRowProps {
  block: PromptBlockView;
  insertion: BlockInsertion;
  onEdit: (block: PromptBlockView) => void;
}

// A block of the library (07-PROMPTS.md): its handle, dragged into the text or onto the outline; its
// name and its description on two lines at most, which show its text under it; Insert, always shown
// (D170) — the keyboard's way too —; its ⋯. A text that cannot be typed in takes no block: no drag, no Insert.
export const BlockRow = ({ block, insertion, onEdit }: BlockRowProps) => {
  const { t } = useTranslation('prompts');
  const [shown, setShown] = useState(false);
  return (
    <li className="flex flex-col">
      <div
        className="flex items-start gap-1 rounded-md px-1 py-1.5 focus-within:bg-secondary hover:bg-secondary"
        draggable={insertion.insertable}
        onDragStart={(event) => startBlockDrag(event.dataTransfer, block.text)}
      >
        <GripVerticalIcon
          aria-hidden
          className={cn('mt-0.5 size-4 shrink-0 text-text-3', !insertion.insertable && 'invisible')}
        />
        <button
          type="button"
          aria-expanded={shown}
          className="flex min-w-0 flex-1 flex-col items-start rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => setShown(!shown)}
        >
          <span className="w-full truncate text-sm font-medium">{block.name}</span>
          <span className="line-clamp-2 w-full text-xs text-text-3 empty:hidden">
            {block.description}
          </span>
        </button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('studio.blockLibrary.insert', { name: block.name })}
          title={t('studio.blockLibrary.insert', { name: block.name })}
          disabled={!insertion.insertable}
          onClick={() => insertion.insert(block)}
        >
          <PlusIcon />
        </Button>
        <BlockMenu block={block} onEdit={onEdit} />
      </div>
      <BlockText shown={shown} text={block.text} />
    </li>
  );
};
