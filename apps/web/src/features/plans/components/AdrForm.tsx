import type { AdrDraftBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { useTranslation } from 'react-i18next';
import { Field, FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@/lib/form/use-schema-form';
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
  const { fieldsRef, invalid, submit } = useSchemaForm<AdrDraftBody, HTMLDivElement>(
    () => parseAdrForm(values),
    (body) => save.mutate({ planId, id: adr?.id, body }, { onSuccess: onDone }),
  );

  return (
    <FieldGroup ref={fieldsRef}>
      <FormField label={t('adrForm.title')}>
        {(id) => (
          <>
            <Input
              id={id}
              name="title"
              value={values.title}
              onChange={(event) => edit('title')(event.target.value)}
              aria-invalid={invalid.has('title')}
            />
            <InvalidField field="title" invalid={invalid} issues={ADR_ISSUES} />
          </>
        )}
      </FormField>
      <FormField
        label={t('adrForm.tags')}
        description={t('adrForm.tagsHint', {
          min: count(TAG_COUNT.min),
          max: count(TAG_COUNT.max),
        })}
      >
        {(id) => (
          <>
            <Input
              id={id}
              name="tags"
              value={values.tags}
              onChange={(event) => edit('tags')(event.target.value)}
              placeholder={t('adrForm.tagsPlaceholder')}
              aria-invalid={invalid.has('tags')}
            />
            <InvalidField field="tags" invalid={invalid} issues={ADR_ISSUES} />
          </>
        )}
      </FormField>
      <FormField label={t('adrForm.body')} description={t('adrForm.bodyHint')}>
        {(id) => (
          <>
            <BoundedTextarea
              id={id}
              name="body"
              rows={16}
              className="font-mono text-xs"
              value={values.body}
              onChange={(event) => edit('body')(event.target.value)}
              aria-invalid={invalid.has('body')}
            />
            <InvalidField field="body" invalid={invalid} issues={ADR_ISSUES} />
          </>
        )}
      </FormField>
      <ErrorNotice error={save.error} />
      <Field orientation="horizontal">
        <BusyButton busy={save.isPending} onClick={submit}>
          {t('drafts.save')}
        </BusyButton>
        <CancelButton onClick={onDone} />
      </Field>
    </FieldGroup>
  );
};
