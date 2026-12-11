import type {
  BuiltinPromptBlockView,
  UpdateBuiltinBlockBody,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { ScrollingDialogContent } from '@tillerly/ui/molecules/ScrollingDialogContent';
import { parseBlockChange, valuesOf } from '../prompt-blocks';
import { useUpdateBuiltinBlock } from '../queries';
import { useBlockFields } from '../use-block-fields';
import { BlockFields } from './BlockFields';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';

interface EditBlockFormProps {
  block: BuiltinPromptBlockView;
  onDone: () => void;
}

// A built-in block's fields as they are, every one sent again — never its id nor its position —, the
// API's refusals said here, the dialog kept.
const EditBlockForm = ({ block, onDone }: EditBlockFormProps) => {
  const { t } = useTranslation('platform');
  const update = useUpdateBuiltinBlock();
  const fields = useBlockFields(valuesOf(block));
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<UpdateBuiltinBlockBody, HTMLFormElement>(
    () => parseBlockChange(fields.values()),
    (body) =>
      update.mutate(
        { id: block.id, body },
        {
          onSuccess: (saved) => {
            toast.success(t('blockForm.saved', { name: saved.name }));
            onDone();
          },
        },
      ),
  );
  return (
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <BlockFields fields={fields} invalid={invalid} />
      <ErrorNotice error={update.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={update.isPending}>
          {t('blockForm.save')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

interface EditBlockDialogProps {
  block: BuiltinPromptBlockView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The row's menu, which opened it: the focus goes back to it.
  returnFocusTo: RefObject<HTMLElement | null>;
}

// Edit, from a block's menu (07-PROMPTS.md §3): the form opens on the block as it was read, each time.
export const EditBlockDialog = ({
  block,
  open,
  onOpenChange,
  returnFocusTo,
}: EditBlockDialogProps) => {
  const { t } = useTranslation('platform');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollingDialogContent
        className="sm:max-w-2xl"
        onCloseAutoFocus={focusBackTo(returnFocusTo)}
      >
        <DialogHeader>
          <DialogTitle>{t('blockForm.editTitle', { name: block.name })}</DialogTitle>
          <DialogDescription>{t('blockForm.description')}</DialogDescription>
        </DialogHeader>
        <EditBlockForm block={block} onDone={() => onOpenChange(false)} />
      </ScrollingDialogContent>
    </Dialog>
  );
};
