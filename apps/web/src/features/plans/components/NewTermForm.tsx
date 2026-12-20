import type { DomainTermBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@tillerly/ui/atoms/card';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { EMPTY_TERM, parseTermForm, TERM_ISSUES, termFilled } from '../form/domain-term';
import { useSaveDomainTerm } from '../queries';

// A new term and its definition. A term already drafted under the same name is updated instead
// (the API's rule); the form starts empty again once it is saved.
const TermFields = ({ planId }: { planId: string }) => {
  const { t } = useTranslation('plans');
  const save = useSaveDomainTerm();
  const { edits: values, edit, saved } = useEdits<DomainTermBody>(EMPTY_TERM);
  const form = useSchemaForm(
    () => parseTermForm(values),
    (body) => save.mutate({ planId, body }, { onSuccess: () => saved(values) }),
    TERM_ISSUES,
    save,
  );

  return (
    <FieldGroup ref={form.fieldsRef}>
      <div className="grid gap-4 sm:grid-cols-2">
        <SchemaField form={form} name="term" label={t('terms.term')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.term}
              onChange={(event) => edit('term')(event.target.value)}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField form={form} name="definition" label={t('terms.definition')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.definition}
              onChange={(event) => edit('definition')(event.target.value)}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
      </div>
      <ErrorNotice error={save.error} />
      <BusyButton
        size="sm"
        variant="outline"
        className="w-fit"
        busy={save.isPending}
        disabled={!termFilled(values)}
        onClick={form.submit}
      >
        {t('terms.add')}
      </BusyButton>
    </FieldGroup>
  );
};

// Under the terms: the form of a new one. Nothing while the plan is publishing.
export const NewTermForm = ({ planId, shown }: { planId: string; shown: boolean }) => {
  if (!shown) {
    return null;
  }
  return (
    <Card size="sm">
      <CardContent>
        <TermFields planId={planId} />
      </CardContent>
    </Card>
  );
};
