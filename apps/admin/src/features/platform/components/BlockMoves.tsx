import type { BuiltinPromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { moveOf, type BlockMove } from '../prompt-blocks';
import { useMoveBuiltinBlock } from '../queries';

interface BlockMovesProps {
  blocks: readonly BuiltinPromptBlockView[];
  index: number;
}

interface MoveButtonProps {
  move: BlockMove | null;
  label: string;
  busy: boolean;
  onMove: (move: BlockMove) => void;
  children: ReactNode;
}

// One move, a button reached by Tab; disabled at the edge of the list; while a move is written, busy,
// keeping the focus (D230).
const MoveButton = ({ move, label, busy, onMove, children }: MoveButtonProps) => (
  <BusyButton
    variant="ghost"
    size="icon-sm"
    aria-label={label}
    busy={busy}
    disabled={move === null}
    onClick={() => move && onMove(move)}
  >
    {children}
  </BusyButton>
);

// Move up and Move down (07-PROMPTS.md §3): the block swapped with its neighbour. The row owns its move,
// and says beside it why it was refused.
export const BlockMoves = ({ blocks, index }: BlockMovesProps) => {
  const { t } = useTranslation('platform');
  const move = useMoveBuiltinBlock();
  const name = blocks[index]?.name;
  return (
    <>
      <MoveButton
        move={moveOf(blocks, index, 'up')}
        label={t('promptBlocks.moveUp', { name })}
        busy={move.isPending}
        onMove={move.mutate}
      >
        <ArrowUpIcon />
      </MoveButton>
      <MoveButton
        move={moveOf(blocks, index, 'down')}
        label={t('promptBlocks.moveDown', { name })}
        busy={move.isPending}
        onMove={move.mutate}
      >
        <ArrowDownIcon />
      </MoveButton>
      <ErrorNotice error={move.error} />
    </>
  );
};
