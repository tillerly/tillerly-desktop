import type {
  CreatePromptBody,
  PromptSourceKind,
  ActorPromptsView,
  PromptSummary,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { optionOf } from '@/lib/form/form';
import { useSchemaForm } from '@/lib/form/use-schema-form';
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
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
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
  invalid: ReadonlySet<string>;
}

// The version to start from, once A version is the start chosen.
const VersionField = ({ shown, prompts, value, onChange, invalid }: VersionFieldProps) => {
  const { t } = useTranslation('prompts');
  if (!shown) {
    return null;
  }
  return (
    <FormField label={t('newPrompt.version')}>
      {(id) => (
        <>
          <NativeSelect
            id={id}
            name={VERSION_FIELD}
            className="w-full"
            value={value}
            aria-invalid={invalid.has(VERSION_FIELD)}
            onChange={(event) => onChange(event.target.value)}
          >
            <NativeSelectOption value="">{t('newPrompt.chooseVersion')}</NativeSelectOption>
            {prompts.map((prompt) => (
              <PromptVersions key={prompt.id} prompt={prompt} />
            ))}
          </NativeSelect>
          <InvalidField field={VERSION_FIELD} invalid={invalid} issues={NEW_PROMPT_ISSUES} />
        </>
      )}
    </FormField>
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
  const form = useSchemaForm<CreatePromptBody, HTMLFormElement>(
    () => parseNewPrompt(part.actorType, name, sourceOf(kind, versionId)),
    (body) => createAndOpen(body, onCreated),
  );
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <FormField label={t('newPrompt.name')}>
        {(id) => (
          <>
            <Input
              id={id}
              name={NAME_FIELD}
              value={name}
              aria-invalid={form.invalid.has(NAME_FIELD)}
              onChange={(event) => setName(event.target.value)}
            />
            <InvalidField field={NAME_FIELD} invalid={form.invalid} issues={NEW_PROMPT_ISSUES} />
          </>
        )}
      </FormField>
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
        invalid={form.invalid}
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
