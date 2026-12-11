import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { PROJECT_FIELD_ISSUES, ticketFilterOf, type ProjectFormValues } from '../form';
import type { ticketsKeyHintOf, ticketsKeyLabelOf } from '../tickets-key';

interface TicketFilterFieldsProps {
  values: ProjectFormValues;
  // What the chosen connector's tickets are read in (ticketsKeyLabelOf).
  keyLabel: ReturnType<typeof ticketsKeyLabelOf>;
  // What an empty one reads (ticketsKeyHintOf).
  keyHint: ReturnType<typeof ticketsKeyHintOf>;
  invalid: ReadonlySet<string>;
  onChange: (field: 'projectKey' | 'label', value: string) => void;
}

// Which tickets of the chosen site are the project's: the tracker's project — optional, what an empty
// one reads said under it — and a label, with the filter in words under them. Nothing while no
// connector is chosen.
export const TicketFilterFields = ({
  values,
  keyLabel,
  keyHint,
  invalid,
  onChange,
}: TicketFilterFieldsProps) => {
  const { t } = useTranslation('workspace');
  if (values.ticketsConnectorId === '') {
    return null;
  }
  const filter = ticketFilterOf(values);
  const set = (field: 'projectKey' | 'label') => (event: ChangeEvent<HTMLInputElement>) =>
    onChange(field, event.target.value);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t(keyLabel)} description={t(keyHint)}>
          {(id) => (
            <>
              <Input
                id={id}
                name="projectKey"
                value={values.projectKey}
                onChange={set('projectKey')}
                aria-invalid={invalid.has('projectKey')}
              />
              <InvalidField field="projectKey" invalid={invalid} issues={PROJECT_FIELD_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('configure.label')} description={t('configure.optional')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="label"
                value={values.label}
                onChange={set('label')}
                aria-invalid={invalid.has('label')}
              />
              <InvalidField field="label" invalid={invalid} issues={PROJECT_FIELD_ISSUES} />
            </>
          )}
        </FormField>
      </div>
      {filter && <FieldDescription>{t(filter.key, filter.values)}</FieldDescription>}
    </>
  );
};
