import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import {
  authSchemeOf,
  clearedNewConnector,
  EMPTY_NEW_CONNECTOR,
  FIELD_ISSUES,
  type NewConnectorValues,
  parseNewConnector,
} from '../form';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { AUTH_SCHEME, AUTH_SCHEME_OPTIONS } from '@/features/credentials';
import { useCreateConnector } from '../queries';

type TextField = keyof Omit<NewConnectorValues, 'authScheme'>;

// A custom MCP server: any remote one over HTTP, with a credential stored here — in the dialog of the
// header's Add a connector, which shows the new one once added.
export const AddConnector = ({ onAdded }: { onAdded: (connector: ConnectorView) => void }) => {
  const { t } = useTranslation(['connectors', 'credentials']);
  const create = useCreateConnector();
  const { edits: values, edit, reset } = useEdits(EMPTY_NEW_CONNECTOR);
  const form = useSchemaForm(
    () => parseNewConnector(values),
    (body) =>
      create.mutate(body, {
        onSuccess: (connector) => {
          reset(clearedNewConnector(values));
          onAdded(connector);
        },
      }),
    FIELD_ISSUES,
    create,
  );

  const set = (field: TextField) => (event: ChangeEvent<HTMLInputElement>) =>
    edit(field)(event.target.value);

  return (
    <FieldGroup>
      <div ref={form.fieldsRef} className="grid gap-4 sm:grid-cols-2">
        <SchemaField
          form={form}
          name="key"
          label={t('add.key')}
          description={t('add.keyDescription')}
        >
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.key}
              onChange={set('key')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField form={form} name="name" label={t('add.name')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.name}
              onChange={set('name')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField form={form} name="url" label={t('add.url')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.url}
              onChange={set('url')}
              placeholder={t('add.urlPlaceholder')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <FormField label={t('add.authentication')}>
          {(id) => (
            <NativeSelect
              id={id}
              name="authScheme"
              className="w-full"
              value={values.authScheme}
              onChange={(event) =>
                edit('authScheme')(authSchemeOf(event.target.value, values.authScheme))
              }
            >
              {AUTH_SCHEME_OPTIONS.map((scheme) => (
                <NativeSelectOption key={scheme} value={scheme}>
                  {t(`credentials:${AUTH_SCHEME[scheme].option}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      </div>
      <ErrorNotice error={create.error} />
      <BusyButton className="w-fit" busy={create.isPending} onClick={form.submit}>
        {t('add.submit')}
      </BusyButton>
    </FieldGroup>
  );
};
