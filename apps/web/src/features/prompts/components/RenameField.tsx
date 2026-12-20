import type { PromptSummary } from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { Input } from '@tillerly/ui/atoms/input';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import {
  NAME_FIELD,
  parseRename,
  RENAME_ISSUES,
  renameDescribedByOf,
  renameHintIdOf,
} from '../form';
import { useRenamePrompt } from '../queries';

interface RenameFieldProps {
  prompt: PromptSummary;
  onDone: () => void;
}

// Rename, in the row (07-PROMPTS.md, Row menu): Enter saves, Escape cancels. The field names itself
// and keeps its hint; a refused name is said under both.
export const RenameField = ({ prompt, onDone }: RenameFieldProps) => {
  const { t } = useTranslation('prompts');
  const [name, setName] = useState(prompt.name);
  const rename = useRenamePrompt();
  const form = useSchemaForm(
    () => parseRename(name),
    (body) => rename.mutate({ id: prompt.id, body }, { onSuccess: onDone }),
    RENAME_ISSUES,
    rename,
  );
  const hintId = renameHintIdOf(prompt.id);
  return (
    <form
      ref={form.fieldsRef}
      onSubmit={form.onSubmit}
      className="flex min-w-0 flex-1 flex-col gap-1"
    >
      <SchemaField form={form} name={NAME_FIELD}>
        {(control) => (
          <>
            <Input
              id={control.id}
              name={control.name}
              aria-label={t('rename.label', { name: prompt.name })}
              value={name}
              autoFocus
              disabled={rename.isPending}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => event.key === 'Escape' && onDone()}
              aria-invalid={control.invalid}
              aria-describedby={renameDescribedByOf(hintId, control.describedBy)}
            />
            <span id={hintId} className="text-xs text-text-3">
              {t('rename.hint')}
            </span>
          </>
        )}
      </SchemaField>
      <ErrorNotice error={rename.error} />
    </form>
  );
};
