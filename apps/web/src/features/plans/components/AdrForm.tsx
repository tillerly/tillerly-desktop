import { useTranslation } from 'react-i18next';
import { Field, FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { count } from '@tillerly/ui/lib/format/format';
import {
  ADR_ISSUES,
  NO_ADR_EDITS,
  parseAdrForm,
  TAG_COUNT,
  withAdrEdits,
  type AdrEdits,
} from '../form/adr-draft';
import { useSaveAdrDraft } from '../queries';
import { CancelButton } from './CancelButton';
import type { PlanAdrView } from '@tillerly/contracts/plans/plans.types';

interface AdrFormProps {
  planId: string;
  // The ADR edited; none for a new one.
  adr?: PlanAdrView;
  onDone: () => void;
}

// An ADR draft, new or edited, checked by the contract's schema first. The form holds only what the
// member changed.
export const AdrForm = ({ planId, adr, onDone }: AdrFormProps) => {
  const { t } = useTranslation('plans');
  const save = useSaveAdrDraft();
  const { edits, edit } = useEdits<AdrEdits>(NO_ADR_EDITS);
  const values = withAdrEdits(adr, edits);
  const form = useSchemaForm(
    () => parseAdrForm(values),
    (body) => save.mutate({ planId, id: adr?.id, body }, { onSuccess: onDone }),
    ADR_ISSUES,
    save,
  );

  return (
    <FieldGroup ref={form.fieldsRef}>
      <SchemaField form={form} name="title" label={t('adrForm.title')}>
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={values.title}
            onChange={(event) => edit('title')(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <SchemaField
        form={form}
        name="tags"
        label={t('adrForm.tags')}
        description={t('adrForm.tagsHint', {
          min: count(TAG_COUNT.min),
          max: count(TAG_COUNT.max),
        })}
      >
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={values.tags}
            onChange={(event) => edit('tags')(event.target.value)}
            placeholder={t('adrForm.tagsPlaceholder')}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <SchemaField
        form={form}
        name="body"
        label={t('adrForm.body')}
        description={t('adrForm.bodyHint')}
      >
        {(control) => (
          <BoundedTextarea
            id={control.id}
            name={control.name}
            rows={16}
            className="font-mono text-xs"
            value={values.body}
            onChange={(event) => edit('body')(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <ErrorNotice error={save.error} />
      <Field orientation="horizontal">
        <BusyButton busy={save.isPending} onClick={form.submit}>
          {t('drafts.save')}
        </BusyButton>
        <CancelButton onClick={onDone} />
      </Field>
    </FieldGroup>
  );
};
