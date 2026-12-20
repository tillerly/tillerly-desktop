import type {
  PromptSourceKind,
  ActorPromptsView,
  PromptSummary,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { optionOf } from '@tillerly/ui/lib/form/form';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import {
  NAME_FIELD,
  NEW_PROMPT_ISSUES,
  parseNewPrompt,
  SOURCE_KINDS,
  sourceOf,
  sourceOptionsOf,
  startKindOf,
  VERSION_FIELD,
  versionedPromptsOf,
  versionOptionOf,
  versionOptionsOf,
  type NewPromptField,
} from '../form';
import { actorNameOf, newPromptNameOf } from '../library';
import { usePrompt } from '../queries';
import { useCreateAndOpen } from '../use-create-prompt';

// The versions of one prompt, newest first, read when the choice of a version is open.
const PromptVersions = ({ prompt }: { prompt: PromptSummary }) => {
  const read = usePrompt(prompt.id);
  return (
    <NativeSelectOptGroup label={prompt.name}>
      {versionOptionsOf(read.data).map((version) => (
        <NativeSelectOption key={version.id} value={version.id}>
          {versionOptionOf(prompt.name, version.number)}
        </NativeSelectOption>
      ))}
    </NativeSelectOptGroup>
  );
};

interface VersionFieldProps {
  // A version is the start chosen.
  shown: boolean;
  prompts: readonly PromptSummary[];
  value: string;
  onChange: (value: string) => void;
  // The form's refusal at the last submit, and its sentences.
  form: SchemaFields<NewPromptField>;
}

// The version to start from, once A version is the start chosen.
const VersionField = ({ shown, prompts, value, onChange, form }: VersionFieldProps) => {
  const { t } = useTranslation('prompts');
  if (!shown) {
    return null;
  }
  return (
    <SchemaField form={form} name={VERSION_FIELD} label={t('newPrompt.version')}>
      {(control) => (
        <NativeSelect
          id={control.id}
          name={control.name}
          className="w-full"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={control.invalid}
          aria-describedby={control.describedBy}
        >
          <NativeSelectOption value="">{t('newPrompt.chooseVersion')}</NativeSelectOption>
          {prompts.map((prompt) => (
            <PromptVersions key={prompt.id} prompt={prompt} />
          ))}
        </NativeSelect>
      )}
    </SchemaField>
  );
};

// Why A version is not offered, beside the choice.
const NoVersion = ({ part, shown }: { part: ActorPromptsView; shown: boolean }) => {
  const { t } = useTranslation('prompts');
  if (!shown) {
    return null;
  }
  return (
    <p className="text-xs text-text-3">
      {t('newPrompt.noVersion', { actor: actorNameOf(part.actorType) })}
    </p>
  );
};

interface NewPromptFormProps {
  part: ActorPromptsView;
  source: PromptSourceKind;
  onCreated: () => void;
}

const NewPromptForm = ({ part, source, onCreated }: NewPromptFormProps) => {
  const { t } = useTranslation('prompts');
  const versioned = versionedPromptsOf(part.prompts);
  const withVersions = versioned.length > 0;
  const [name, setName] = useState(() => newPromptNameOf(part.actorType, part.prompts));
  const [kind, setKind] = useState(() => startKindOf(source, withVersions));
  const [versionId, setVersionId] = useState('');
  const { create, createAndOpen } = useCreateAndOpen();
  const form = useSchemaForm(
    () => parseNewPrompt(part.actorType, name, sourceOf(kind, versionId)),
    (body) => createAndOpen(body, onCreated),
    NEW_PROMPT_ISSUES,
    create,
  );
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <SchemaField form={form} name={NAME_FIELD} label={t('newPrompt.name')}>
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <div className="flex flex-col gap-2">
        <span id="new-prompt-source" className="text-sm font-medium">
          {t('newPrompt.startFrom')}
        </span>
        <Segmented
          labelledBy="new-prompt-source"
          options={sourceOptionsOf(withVersions)}
          value={kind}
          onChange={(value) => setKind(optionOf(SOURCE_KINDS, value, kind))}
        />
        <NoVersion part={part} shown={!withVersions} />
      </div>
      <VersionField
        shown={kind === 'version'}
        prompts={versioned}
        value={versionId}
        onChange={setVersionId}
        form={form}
      />
      <ErrorNotice error={create.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={create.isPending}>
          {t('newPrompt.create')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

interface NewPromptDialogProps {
  part: ActorPromptsView;
  // What it opens on, as the menu chose it.
  source: PromptSourceKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// New prompt (07-PROMPTS.md): its name, prefilled, and what it starts from — blank, the Default
// instructions, or one of the member's versions of the actor. Created, it opens.
export const NewPromptDialog = ({ part, source, open, onOpenChange }: NewPromptDialogProps) => {
  const { t } = useTranslation('prompts');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('newPrompt.title', { actor: actorNameOf(part.actorType) })}</DialogTitle>
        </DialogHeader>
        <NewPromptForm part={part} source={source} onCreated={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};
