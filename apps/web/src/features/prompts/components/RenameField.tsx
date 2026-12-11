import type {
  RenamePromptBody,
  PromptSummary,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { Input } from '@tillerly/ui/atoms/input';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { NAME_FIELD, parseRename, RENAME_ISSUES } from '../form';
import { useRenamePrompt } from '../queries';

interface RenameFieldProps {
  prompt: PromptSummary;
  onDone: () => void;
}

// Rename, in the row (07-PROMPTS.md, Row menu): Enter saves, Escape cancels.
export const RenameField = ({ prompt, onDone }: RenameFieldProps) => {
  const { t } = useTranslation('prompts');
  const [name, setName] = useState(prompt.name);
  const rename = useRenamePrompt();
  const form = useSchemaForm<RenamePromptBody, HTMLFormElement>(
    () => parseRename(name),
    (body) => rename.mutate({ id: prompt.id, body }, { onSuccess: onDone }),
  );
  return (
    <form
      ref={form.fieldsRef}
      onSubmit={form.onSubmit}
      className="flex min-w-0 flex-1 flex-col gap-1"
    >
      <Input
        name={NAME_FIELD}
        aria-label={t('rename.label', { name: prompt.name })}
        aria-describedby={`rename-${prompt.id}-hint`}
        value={name}
        autoFocus
        disabled={rename.isPending}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onDone()}
      />
      <span id={`rename-${prompt.id}-hint`} className="text-xs text-text-3">
        {t('rename.hint')}
      </span>
      <InvalidField field={NAME_FIELD} invalid={form.invalid} issues={RENAME_ISSUES} />
      <ErrorNotice error={rename.error} />
    </form>
  );
};
