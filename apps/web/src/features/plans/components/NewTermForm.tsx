import type { DomainTermBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@tillerly/ui/atoms/card';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { EMPTY_TERM, parseTermForm, TERM_ISSUES, termFilled } from '../form/domain-term';
import { useSaveDomainTerm } from '../queries';

// A new term and its definition. A term already drafted under the same name is updated instead
// (the API's rule); the form starts empty again once it is saved.
const TermFields = ({ planId }: { planId: string }) => {
  const { t } = useTranslation('plans');
  const save = useSaveDomainTerm();
  const { edits: values, edit, reset } = useEdits<DomainTermBody>(EMPTY_TERM);
  const { fieldsRef, invalid, submit } = useSchemaForm<DomainTermBody, HTMLDivElement>(
    () => parseTermForm(values),
    (body) => save.mutate({ planId, body }, { onSuccess: () => reset() }),
  );

  return (
    <FieldGroup ref={fieldsRef}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('terms.term')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="term"
                value={values.term}
                onChange={(event) => edit('term')(event.target.value)}
                aria-invalid={invalid.has('term')}
              />
              <InvalidField field="term" invalid={invalid} issues={TERM_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('terms.definition')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="definition"
                value={values.definition}
                onChange={(event) => edit('definition')(event.target.value)}
                aria-invalid={invalid.has('definition')}
              />
              <InvalidField field="definition" invalid={invalid} issues={TERM_ISSUES} />
            </>
          )}
        </FormField>
      </div>
      <ErrorNotice error={save.error} />
      <BusyButton
        size="sm"
        variant="outline"
        className="w-fit"
        busy={save.isPending}
        disabled={!termFilled(values)}
        onClick={submit}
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
