import type { BuiltinPromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { TableCell, TableRow } from '@tillerly/ui/atoms/table';
import { RowActionsCell } from '@tillerly/ui/molecules/RowActionsCell';
import { actorsLineOf } from '../prompt-blocks';
import { BlockMenu } from './BlockMenu';
import { BlockMoves } from './BlockMoves';

interface PromptBlockRowProps {
  // Every block, in its order: a move reads the neighbour.
  blocks: readonly BuiltinPromptBlockView[];
  index: number;
  block: BuiltinPromptBlockView;
}

// A built-in block (07-PROMPTS.md §3): its name, its id in mono, its actors and its description, then
// its moves and its menu.
export const PromptBlockRow = ({ blocks, index, block }: PromptBlockRowProps) => (
  <TableRow>
    <TableCell className="font-medium">{block.name}</TableCell>
    <TableCell className="font-mono text-muted-foreground">{block.id}</TableCell>
    <TableCell>{actorsLineOf(block.actors)}</TableCell>
    <TableCell className="whitespace-normal text-muted-foreground">{block.description}</TableCell>
    <RowActionsCell>
      <span className="inline-flex items-center gap-1">
        <BlockMoves blocks={blocks} index={index} />
        <BlockMenu block={block} />
      </span>
    </RowActionsCell>
  </TableRow>
);
