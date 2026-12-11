import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import {
  PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH,
  PROMPT_BLOCK_NAME_MAX_LENGTH,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.constants';
import type { CreatePromptBlockBody } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { actorNameOf, PROMPT_ACTORS } from '../../library';
import { BlockTextEditor } from '../../components/BlockTextEditor';
import {
  BLOCK_FIELDS,
  BLOCK_ISSUES,
  blockFormValuesOf,
  dialogConfirmOf,
  dialogTitleOf,
  parseBlock,
  withActor,
  type BlockEditing,
} from './block-form';
import { useSaveBlock } from './use-save-block';

interface ActorsFieldProps {
  actors: ReadonlySet<ActorType>;
  onChange: (actors: ReadonlySet<ActorType>) => void;
  invalid: ReadonlySet<string>;
}

// For: a checkbox per actor, at least one.
const ActorsField = ({ actors, onChange, invalid }: ActorsFieldProps) => {
  const { t } = useTranslation('prompts');
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{t('studio.blockLibrary.dialog.actors')}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {PROMPT_ACTORS.map((actor) => (
          <label key={actor} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={actors.has(actor)}
              onCheckedChange={(checked) => onChange(withActor(actors, actor, checked === true))}
            />
            {actorNameOf(actor)}
          </label>
        ))}
      </div>
      <InvalidField field={BLOCK_FIELDS.actors} invalid={invalid} issues={BLOCK_ISSUES} />
    </fieldset>
  );
};

interface BlockFormProps {
  editing: BlockEditing;
  actor: ActorType;
  onSaved: () => void;
}

const BlockForm = ({ editing, actor, onSaved }: BlockFormProps) => {
  const { t } = useTranslation('prompts');
  const [start] = useState(() => blockFormValuesOf(editing, actor));
  const [name, setName] = useState(start.name);
  const [description, setDescription] = useState(start.description);
  const [actors, setActors] = useState(start.actors);
  const [text, setText] = useState(start.text);
  // The editor's placeholders follow the actors checked, as the API checks the block against them.
  const checked = useMemo(() => Array.from(actors), [actors]);
  const saving = useSaveBlock(editing, onSaved);
  const form = useSchemaForm<CreatePromptBlockBody, HTMLFormElement>(
    () => parseBlock({ name, description, actors, text }),
    saving.save,
  );
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <FormField label={t('studio.blockLibrary.dialog.name')}>
        {(id) => (
          <>
            <Input
              id={id}
              name={BLOCK_FIELDS.name}
              value={name}
              maxLength={PROMPT_BLOCK_NAME_MAX_LENGTH}
              aria-invalid={form.invalid.has(BLOCK_FIELDS.name)}
              onChange={(event) => setName(event.target.value)}
            />
            <InvalidField field={BLOCK_FIELDS.name} invalid={form.invalid} issues={BLOCK_ISSUES} />
          </>
        )}
      </FormField>
      <FormField label={t('studio.blockLibrary.dialog.description')}>
        {(id) => (
          <>
            <Input
              id={id}
              name={BLOCK_FIELDS.description}
              value={description}
              maxLength={PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH}
              aria-invalid={form.invalid.has(BLOCK_FIELDS.description)}
              onChange={(event) => setDescription(event.target.value)}
            />
            <InvalidField
              field={BLOCK_FIELDS.description}
              invalid={form.invalid}
              issues={BLOCK_ISSUES}
            />
          </>
        )}
      </FormField>
      <ActorsField actors={actors} onChange={setActors} invalid={form.invalid} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('studio.blockLibrary.dialog.text')}</span>
        <BlockTextEditor
          initialText={start.text}
          actors={checked}
          label={t('studio.blockLibrary.dialog.textLabel')}
          onText={setText}
        />
        <InvalidField field={BLOCK_FIELDS.text} invalid={form.invalid} issues={BLOCK_ISSUES} />
      </div>
      <ErrorNotice error={saving.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={saving.busy}>
          {dialogConfirmOf(editing)}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

interface BlockDialogProps {
  // What it is open on; closed with none.
  editing: BlockEditing | null;
  // The prompt's actor: a new block is for it at first.
  actor: ActorType;
  onClose: () => void;
}

// New block and Edit (07-PROMPTS.md): a name, an optional description, the actors it is for — the
// prompt's checked at first —, its text in the Studio's editor. The API's refusals — a placeholder
// none of its actors fills, a workflow tool named — are said in it as it words them, the dialog
// kept.
export const BlockDialog = ({ editing, actor, onClose }: BlockDialogProps) => {
  if (editing === null) {
    return null;
  }
  return (
    <Dialog open onOpenChange={(open) => open || onClose()}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{dialogTitleOf(editing)}</DialogTitle>
        </DialogHeader>
        <BlockForm editing={editing} actor={actor} onSaved={onClose} />
      </DialogContent>
    </Dialog>
  );
};
