import type {
  ConnectorAuthMode,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import { EXPIRING_WITHIN_DAYS } from '@tillerly/contracts/credentials/credentials.constants';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { urlFieldOf } from '../connector-card';
import { credentialHelpOf, harnessHelpOf } from '../connector-help';
import { inputHintsOf, type ConnectorFormValues } from '../connector-form';
import { type IssueField } from '../form';
import { useHarnessAccount } from '../harness-account';
import { ConnectorHelp } from './ConnectorHelp';
import {
  AUTH_SCHEME,
  SCHEME_INPUT_TYPE,
  SCHEME_INPUTS,
  SchemeInputField,
  type SchemeInput,
} from '@/features/credentials';

// The fields of the connector chosen, in the detail pane, by how it authenticates (`FIELDS_OF`):
// authorized in the harness, its help and server name; with a stored credential, its help, its
// URL, the inputs of its scheme — always empty — and its expiry. A field the contract refuses says
// so beside it (`form`).
export interface ConnectorFieldsProps {
  connector: ConnectorView;
  values: ConnectorFormValues;
  form: SchemaFields<IssueField>;
  onChange: <K extends keyof ConnectorFormValues>(field: K) => (value: string) => void;
}

// Authorized in the harness: how to authorize it there, and the name of its server there, which
// names its tools. Empty: its name.
const HarnessFields = ({ connector, values, form, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation('connectors');
  const account = useHarnessAccount();
  return (
    <>
      <ConnectorHelp help={harnessHelpOf(connector.guidance)} />
      <SchemaField form={form} name="harnessServerName" label={t('card.serverName', { account })}>
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={values.harnessServerName}
            onChange={(event) => onChange('harnessServerName')(event.target.value)}
            placeholder={t('card.serverNamePlaceholder')}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
    </>
  );
};

// Where it answers, for the connectors whose URL is edited here; none for the others.
const UrlField = ({ connector, values, form, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation('connectors');
  const field = urlFieldOf(connector);
  if (field === null) {
    return null;
  }
  return (
    <SchemaField form={form} name="url" label={t(field.label)}>
      {(control) => (
        <Input
          id={control.id}
          name={control.name}
          value={values.url}
          onChange={(event) => onChange('url')(event.target.value)}
          placeholder={field.placeholder && t(field.placeholder)}
          aria-invalid={control.invalid}
          aria-describedby={control.describedBy}
        />
      )}
    </SchemaField>
  );
};

// A credential stored here: how to create it, its address, the inputs its scheme asks for — always
// empty, the stored secret's last characters as the placeholder —, and its expiry.
const CredentialFields = ({ connector, values, form, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation(['connectors', 'credentials']);
  const hints = inputHintsOf(connector.credential);
  const inputLabels: Record<SchemeInput, string> = {
    username: t('credentials:form.accountEmail'),
    secret: t(`credentials:${AUTH_SCHEME[connector.authScheme].secret}`),
    applicationKey: t('credentials:form.applicationKey'),
  };
  return (
    <>
      <ConnectorHelp help={credentialHelpOf(connector.guidance)} />
      <UrlField connector={connector} values={values} form={form} onChange={onChange} />
      {SCHEME_INPUTS[connector.authScheme].map((spec) => (
        <SchemeInputField
          key={spec.input}
          spec={spec}
          label={inputLabels[spec.input]}
          description={hints[spec.input].saysStored ? t('detail.secretHint') : undefined}
          form={form}
        >
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              type={SCHEME_INPUT_TYPE[spec.input].type}
              value={values[spec.input]}
              onChange={(event) => onChange(spec.input)(event.target.value)}
              placeholder={hints[spec.input].placeholder}
              autoComplete={SCHEME_INPUT_TYPE[spec.input].autoComplete}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemeInputField>
      ))}
      <SchemaField
        form={form}
        name="expiresAt"
        label={t('credentials:form.expiresOn')}
        description={t('credentials:form.expiryHint', { count: EXPIRING_WITHIN_DAYS })}
      >
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            type="date"
            value={values.expiresAt}
            onChange={(event) => onChange('expiresAt')(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
    </>
  );
};

// The fields of the connector chosen, by how it authenticates.
export const FIELDS_OF: Record<ConnectorAuthMode, ComponentType<ConnectorFieldsProps>> = {
  harness: HarnessFields,
  credential: CredentialFields,
};
