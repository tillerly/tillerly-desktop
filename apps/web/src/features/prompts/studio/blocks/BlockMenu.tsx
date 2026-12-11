import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { errorSentence } from '@/lib/http/error-sentence';
import { useDeleteBlock, useDuplicateBlock } from '../../queries';
import { BLOCK_MENU, type BlockAction } from './blocks';
import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';

interface BlockMenuProps {
  block: PromptBlockView;
  // Edit opened on a block of the member's: this one, or the copy just made.
  onEdit: (block: PromptBlockView) => void;
}

// A write of the menu refused: said in a toast, the menu being closed by then.
const refused = (error: Error) => toast.error(errorSentence(error));

// The ⋯ of a block's row (07-PROMPTS.md): a built-in block's Duplicate as yours; a block of the
// member's Edit, Duplicate and Delete — asked first. A copy opens in Edit, to be made the member's own.
export const BlockMenu = ({ block, onEdit }: BlockMenuProps) => {
  const { t } = useTranslation('prompts');
  const [deleting, setDeleting] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const duplicate = useDuplicateBlock();
  const remove = useDeleteBlock();
  const handlers: Record<BlockAction, () => void> = {
    edit: () => onEdit(block),
    duplicate: () =>
      duplicate.mutate(
        { id: block.id, body: { origin: block.origin } },
        { onSuccess: onEdit, onError: refused },
      ),
    delete: () => setDeleting(true),
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon-xs"
            aria-label={t('studio.blockLibrary.actions', { name: block.name })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {BLOCK_MENU[block.origin].map((item) => (
            <DropdownMenuItem
              key={item.action}
              variant={item.variant}
              onSelect={handlers[item.action]}
            >
              {t(item.key)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        returnFocusTo={trigger}
        title={t('studio.blockLibrary.delete.title', { name: block.name })}
        description={t('studio.blockLibrary.delete.description')}
        confirmLabel={t('studio.blockLibrary.delete.confirm')}
        destructive
        onConfirm={() => remove.mutate(block.id, { onError: refused })}
      />
    </>
  );
};
