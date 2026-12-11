import type { BuiltinPromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { useTranslation } from 'react-i18next';
import { Table, TableBody } from '@tillerly/ui/atoms/table';
import { ColumnHeads } from '@tillerly/ui/organisms/ColumnHeads';
import { PROMPT_BLOCK_COLUMNS } from '../labels';
import { PromptBlockRow } from './PromptBlockRow';

// The built-in blocks, in the order the API answers them: their position, the members' Block Library's.
export const PromptBlocksTable = ({ blocks }: { blocks: readonly BuiltinPromptBlockView[] }) => {
  const { t } = useTranslation('platform');
  return (
    <Table>
      <ColumnHeads columns={PROMPT_BLOCK_COLUMNS} labelOf={(label) => t(label)} />
      <TableBody>
        {blocks.map((block, index) => (
          <PromptBlockRow key={block.id} blocks={blocks} index={index} block={block} />
        ))}
      </TableBody>
    </Table>
  );
};
