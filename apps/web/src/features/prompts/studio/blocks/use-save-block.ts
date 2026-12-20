import type {
  CreatePromptBlockBody,
  PromptBlockView,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { refusalOf } from '@tillerly/ui/lib/form/form';
import { useCreateBlock, useUpdateBlock } from '../../queries';
import { blockChangeOf, type BlockEditing } from './block-form';

// The dialog's write: a new block created, or the member's block changed — every field sent, its
// description cleared when left empty. The API's refusals are the mutation's error, said in the
// dialog.
export const useSaveBlock = (editing: BlockEditing, onSaved: (block: PromptBlockView) => void) => {
  const create = useCreateBlock();
  const update = useUpdateBlock();
  const save = (body: CreatePromptBlockBody) => {
    if (editing.kind === 'new') {
      create.mutate(body, { onSuccess: onSaved });
      return;
    }
    update.mutate({ id: editing.block.id, body: blockChangeOf(body) }, { onSuccess: onSaved });
  };
  const error = editing.kind === 'new' ? create.error : update.error;
  // The refusal of the last save, forgotten once a field is edited while it stands: either write's.
  const forget = () => {
    create.reset();
    update.reset();
  };
  return {
    save,
    refusal: refusalOf(error, forget),
    error,
    busy: create.isPending || update.isPending,
  };
};
