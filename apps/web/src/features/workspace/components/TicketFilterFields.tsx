import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { ticketFilterOf, type ProjectFormValues, type ProjectIssueField } from '../form';
import type { ticketsKeyHintOf, ticketsKeyLabelOf } from '../tickets-key';

interface TicketFilterFieldsProps {
  values: ProjectFormValues;
  // What the chosen connector's tickets are read in (ticketsKeyLabelOf).
  keyLabel: ReturnType<typeof ticketsKeyLabelOf>;
  // What an empty one reads (ticketsKeyHintOf).
  keyHint: ReturnType<typeof ticketsKeyHintOf>;
  form: SchemaFields<ProjectIssueField>;
  onChange: (field: 'projectKey' | 'label', value: string) => void;
}

// Which tickets of the chosen site are the project's: the tracker's project — optional, what an empty
// one reads said under it — and a label, with the filter in words under them. Nothing while no
// connector is chosen.
export const TicketFilterFields = ({
  values,
  keyLabel,
  keyHint,
  form,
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
        <SchemaField form={form} name="projectKey" label={t(keyLabel)} description={t(keyHint)}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.projectKey}
              onChange={set('projectKey')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField
          form={form}
          name="label"
          label={t('configure.label')}
          description={t('configure.labelHint')}
        >
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.label}
              onChange={set('label')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
      </div>
      {filter && <FieldDescription>{t(filter.key, filter.values)}</FieldDescription>}
    </>
  );
};
