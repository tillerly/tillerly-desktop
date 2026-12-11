import type {
  CreateConnectorBody,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import {
  authSchemeOf,
  clearedNewConnector,
  EMPTY_NEW_CONNECTOR,
  FIELD_ISSUES,
  type NewConnectorValues,
  parseNewConnector,
} from '../form';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { AUTH_SCHEME, AUTH_SCHEME_OPTIONS } from '../labels';
import { useCreateConnector } from '../queries';

type TextField = keyof Omit<NewConnectorValues, 'authScheme'>;

// A custom MCP server: any remote one over HTTP, with a credential stored here — in the dialog of the
// header's Add a connector, which shows the new one once added.
export const AddConnector = ({ onAdded }: { onAdded: (connector: ConnectorView) => void }) => {
  const { t } = useTranslation('connectors');
  const create = useCreateConnector();
  const { edits: values, edit, reset } = useEdits(EMPTY_NEW_CONNECTOR);
  const {
    fieldsRef,
    invalid,
    submit: add,
  } = useSchemaForm<CreateConnectorBody, HTMLDivElement>(
    () => parseNewConnector(values),
    (body) =>
      create.mutate(body, {
        onSuccess: (connector) => {
          reset(clearedNewConnector(values));
          onAdded(connector);
        },
      }),
  );

  const set = (field: TextField) => (event: ChangeEvent<HTMLInputElement>) =>
    edit(field)(event.target.value);

  return (
    <FieldGroup>
      <div ref={fieldsRef} className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('add.key')} description={t('add.keyDescription')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="key"
                value={values.key}
                onChange={set('key')}
                aria-invalid={invalid.has('key')}
              />
              <InvalidField field="key" invalid={invalid} issues={FIELD_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('add.name')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="name"
                value={values.name}
                onChange={set('name')}
                aria-invalid={invalid.has('name')}
              />
              <InvalidField field="name" invalid={invalid} issues={FIELD_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('add.url')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="url"
                value={values.url}
                onChange={set('url')}
                placeholder={t('add.urlPlaceholder')}
                aria-invalid={invalid.has('url')}
              />
              <InvalidField field="url" invalid={invalid} issues={FIELD_ISSUES} />
            </>
          )}
        </FormField>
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
                  {t(AUTH_SCHEME[scheme].option)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      </div>
      <ErrorNotice error={create.error} />
      <BusyButton className="w-fit" busy={create.isPending} onClick={add}>
        {t('add.submit')}
      </BusyButton>
    </FieldGroup>
  );
};
