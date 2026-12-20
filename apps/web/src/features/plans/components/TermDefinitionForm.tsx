import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldGroup } from '@tillerly/ui/atoms/field';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { parseTermForm, TERM_ISSUES } from '../form/domain-term';
import { useSaveDomainTerm } from '../queries';
import { CancelButton } from './CancelButton';
import type { PlanDomainTermView } from '@tillerly/contracts/plans/plans.types';

interface TermDefinitionFormProps {
  planId: string;
  term: PlanDomainTermView;
  onDone: () => void;
}

// The definition of a term, edited in its card; the term itself stays. Until it is changed, it
// shows the definition as the API answers it.
export const TermDefinitionForm = ({ planId, term, onDone }: TermDefinitionFormProps) => {
  const { t } = useTranslation('plans');
  const save = useSaveDomainTerm();
  const [edited, setEdited] = useState<string | null>(null);
  const definition = edited ?? term.definition;
  // The refused field is the one input there is: it keeps the focus it has.
  const form = useSchemaForm(
    () => parseTermForm({ term: term.term, definition }),
    (body) => save.mutate({ planId, id: term.id, body }, { onSuccess: onDone }),
    TERM_ISSUES,
    save,
  );

  return (
    <FieldGroup>
      {/* In the card of its term, which says what it defines: the textarea names itself. */}
      <SchemaField form={form} name="definition">
        {(control) => (
          <BoundedTextarea
            id={control.id}
            name={control.name}
            rows={4}
            value={definition}
            aria-label={t('terms.definition')}
            onChange={(event) => setEdited(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <ErrorNotice error={save.error} />
      <Field orientation="horizontal">
        <BusyButton size="sm" busy={save.isPending} onClick={form.submit}>
          {t('drafts.save')}
        </BusyButton>
        <CancelButton size="sm" onClick={onDone} />
      </Field>
    </FieldGroup>
  );
};
