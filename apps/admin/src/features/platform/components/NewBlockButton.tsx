import type { CreateBuiltinBlockBody } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { ScrollingDialogContent } from '@tillerly/ui/molecules/ScrollingDialogContent';
import { BLOCK_ISSUES, NO_BLOCK, parseNewBlock } from '../prompt-blocks';
import { useCreateBuiltinBlock } from '../queries';
import { useBlockFields } from '../use-block-fields';
import { BlockFields } from './BlockFields';

// A new built-in block: its id, chosen once, then its fields; checked by the contract's schema, then by
// the API, whose refusals — a placeholder none of its actors fills, a workflow tool named, an id or a
// name taken — are said here, the dialog kept. Once made, it is said made and the dialog closes: the
// list shows it, last.
const NewBlockForm = ({ onDone }: { onDone: () => void }) => {
  const { t } = useTranslation('platform');
  const create = useCreateBuiltinBlock();
  const [id, setId] = useState('');
  const fields = useBlockFields(NO_BLOCK);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<CreateBuiltinBlockBody, HTMLFormElement>(
    () => parseNewBlock(id, fields.values()),
    (body) =>
      create.mutate(body, {
        onSuccess: (block) => {
          toast.success(t('blockForm.created', { name: block.name }));
          onDone();
        },
      }),
  );
  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words.
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label={t('blockForm.id')} description={t('blockForm.idDescription')}>
        {(fieldId, describedBy) => (
          <>
            <Input
              id={fieldId}
              name="id"
              autoComplete="off"
              autoFocus
              spellCheck={false}
              className="font-mono"
              value={id}
              onChange={(event) => setId(event.target.value)}
              aria-describedby={describedBy}
              aria-invalid={invalid.has('id')}
            />
            <InvalidField field="id" invalid={invalid} issues={BLOCK_ISSUES} />
          </>
        )}
      </FormField>
      <BlockFields fields={fields} invalid={invalid} />
      <ErrorNotice error={create.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={create.isPending}>
          {t('blockForm.create')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

// The primary action of the page (07-PROMPTS.md §3): the block's form in a dialog. It opens empty each
// time, and keeps what it shows while it closes.
export const NewBlockButton = () => {
  const { t } = useTranslation('platform');
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild onClick={() => setOpened((count) => count + 1)}>
        <Button>
          <PlusIcon data-icon="inline-start" />
          {t('blockForm.newAction')}
        </Button>
      </DialogTrigger>
      <ScrollingDialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('blockForm.newTitle')}</DialogTitle>
          <DialogDescription>{t('blockForm.description')}</DialogDescription>
        </DialogHeader>
        <NewBlockForm key={opened} onDone={() => setOpen(false)} />
      </ScrollingDialogContent>
    </Dialog>
  );
};
