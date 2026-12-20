import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import {
  PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH,
  PROMPT_BLOCK_NAME_MAX_LENGTH,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.constants';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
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
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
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
  type BlockField,
} from './block-form';
import { useSaveBlock } from './use-save-block';

interface ActorsFieldProps {
  actors: ReadonlySet<ActorType>;
  onChange: (actors: ReadonlySet<ActorType>) => void;
  // The form's refusal at the last submit, and its sentences.
  form: SchemaFields<BlockField>;
}

// For: a checkbox per actor, at least one; the group described by its refusal.
const ActorsField = ({ actors, onChange, form }: ActorsFieldProps) => {
  const { t } = useTranslation('prompts');
  return (
    <SchemaField
      form={form}
      name={BLOCK_FIELDS.actors}
      legend={t('studio.blockLibrary.dialog.actors')}
    >
      {(control) => (
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {PROMPT_ACTORS.map((actor) => (
            <label key={actor} className="flex items-center gap-2 text-sm">
              <Checkbox
                name={control.name}
                aria-invalid={control.invalid}
                checked={actors.has(actor)}
                onCheckedChange={(checked) => onChange(withActor(actors, actor, checked === true))}
              />
              {actorNameOf(actor)}
            </label>
          ))}
        </div>
      )}
    </SchemaField>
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
  const form = useSchemaForm(
    () => parseBlock({ name, description, actors, text }),
    saving.save,
    BLOCK_ISSUES,
    saving.refusal,
  );
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <SchemaField
        form={form}
        name={BLOCK_FIELDS.name}
        label={t('studio.blockLibrary.dialog.name')}
      >
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={name}
            maxLength={PROMPT_BLOCK_NAME_MAX_LENGTH}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <SchemaField
        form={form}
        name={BLOCK_FIELDS.description}
        label={t('studio.blockLibrary.dialog.description')}
      >
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={description}
            maxLength={PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH}
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <ActorsField actors={actors} onChange={setActors} form={form} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('studio.blockLibrary.dialog.text')}</span>
        {/* The editor names itself, and takes its attributes once: its refusal is announced. */}
        <SchemaField form={form} name={BLOCK_FIELDS.text}>
          {() => (
            <BlockTextEditor
              initialText={start.text}
              actors={checked}
              label={t('studio.blockLibrary.dialog.textLabel')}
              onText={setText}
            />
          )}
        </SchemaField>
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
