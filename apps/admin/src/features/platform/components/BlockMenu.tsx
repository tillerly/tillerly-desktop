import type { BuiltinPromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useDeleteBuiltinBlock } from '../queries';
import { EditBlockDialog } from './EditBlockDialog';

// A block's menu (07-PROMPTS.md §3): Edit, then Delete, quiet and last, asked first. The row owns its
// delete, and says beside it why it was refused.
export const BlockMenu = ({ block }: { block: BuiltinPromptBlockView }) => {
  const { t } = useTranslation('platform');
  const remove = useDeleteBuiltinBlock();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const confirmDelete = () =>
    remove.mutate(block.id, {
      onSuccess: () => toast.success(t('promptBlocks.deleted', { name: block.name })),
    });
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menu}
            variant="ghost"
            size="icon-sm"
            aria-label={t('promptBlocks.menu', { name: block.name })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            {t('promptBlocks.edit')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
            {t('promptBlocks.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditBlockDialog
        block={block}
        open={editing}
        onOpenChange={setEditing}
        returnFocusTo={menu}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        returnFocusTo={menu}
        title={t('promptBlocks.deleteTitle', { name: block.name })}
        description={t('promptBlocks.deleteDescription')}
        confirmLabel={t('promptBlocks.deleteConfirm')}
        destructive
        onConfirm={confirmDelete}
      />
      <ErrorNotice error={remove.error} />
    </>
  );
};
