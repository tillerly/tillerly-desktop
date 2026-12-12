import type {
  ConnectorAuthMode,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import { EXPIRING_WITHIN_DAYS } from '@tillerly/contracts/credentials/credentials.constants';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { urlFieldOf } from '../connector-card';
import { credentialHelpOf, harnessHelpOf } from '../connector-help';
import { inputHintsOf, type ConnectorFormValues } from '../connector-form';
import { FIELD_ISSUES, SCHEME_INPUT_TYPE, SCHEME_INPUTS, type SchemeInput } from '../form';
import { useHarnessAccount } from '../harness-account';
import { AUTH_SCHEME } from '../labels';
import { ConnectorHelp } from './ConnectorHelp';

// The fields of the connector chosen, in the detail pane, by how it authenticates (`FIELDS_OF`):
// authorized in the harness, its help and server name; with a stored credential, its help, its
// URL, the inputs of its scheme — always empty — and its expiry.
export interface ConnectorFieldsProps {
  connector: ConnectorView;
  values: ConnectorFormValues;
  invalid: ReadonlySet<string>;
  onChange: <K extends keyof ConnectorFormValues>(field: K) => (value: string) => void;
}

// Authorized in the harness: how to authorize it there, and the name of its server there, which
// names its tools. Empty: its name.
const HarnessFields = ({ connector, values, invalid, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation('connectors');
  const account = useHarnessAccount();
  return (
    <>
      <ConnectorHelp help={harnessHelpOf(connector.guidance)} />
      <FormField label={t('card.serverName', { account })}>
        {(id) => (
          <>
            <Input
              id={id}
              name="harnessServerName"
              value={values.harnessServerName}
              onChange={(event) => onChange('harnessServerName')(event.target.value)}
              placeholder={t('card.serverNamePlaceholder')}
              aria-invalid={invalid.has('harnessServerName')}
            />
            <InvalidField field="harnessServerName" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
    </>
  );
};

// Where it answers, for the connectors whose URL is edited here; none for the others.
const UrlField = ({ connector, values, invalid, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation('connectors');
  const field = urlFieldOf(connector);
  if (field === null) {
    return null;
  }
  return (
    <FormField label={t(field.label)}>
      {(id) => (
        <>
          <Input
            id={id}
            name="url"
            value={values.url}
            onChange={(event) => onChange('url')(event.target.value)}
            placeholder={field.placeholder && t(field.placeholder)}
            aria-invalid={invalid.has('url')}
          />
          <InvalidField field="url" invalid={invalid} issues={FIELD_ISSUES} />
        </>
      )}
    </FormField>
  );
};

// A credential stored here: how to create it, its address, the inputs its scheme asks for — always
// empty, the stored secret's last characters as the placeholder —, and its expiry.
const CredentialFields = ({ connector, values, invalid, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation('connectors');
  const hints = inputHintsOf(connector.credential);
  const inputLabels: Record<SchemeInput, string> = {
    username: t('form.accountEmail'),
    secret: t(AUTH_SCHEME[connector.authScheme].secret),
    applicationKey: t('form.applicationKey'),
  };
  return (
    <>
      <ConnectorHelp help={credentialHelpOf(connector.guidance)} />
      <UrlField connector={connector} values={values} invalid={invalid} onChange={onChange} />
      {SCHEME_INPUTS[connector.authScheme].map(({ input, field }) => (
        <FormField
          key={input}
          label={inputLabels[input]}
          description={hints[input].saysStored ? t('detail.secretHint') : undefined}
        >
          {(id) => (
            <>
              <Input
                id={id}
                name={field}
                type={SCHEME_INPUT_TYPE[input].type}
                value={values[input]}
                onChange={(event) => onChange(input)(event.target.value)}
                placeholder={hints[input].placeholder}
                autoComplete={SCHEME_INPUT_TYPE[input].autoComplete}
                aria-invalid={invalid.has(field)}
              />
              <InvalidField field={field} invalid={invalid} issues={FIELD_ISSUES} />
            </>
          )}
        </FormField>
      ))}
      <FormField
        label={t('form.expiresOn')}
        description={t('form.expiryHint', { count: EXPIRING_WITHIN_DAYS })}
      >
        {(id) => (
          <>
            <Input
              id={id}
              name="expiresAt"
              type="date"
              value={values.expiresAt}
              onChange={(event) => onChange('expiresAt')(event.target.value)}
              aria-invalid={invalid.has('expiresAt')}
            />
            <InvalidField field="expiresAt" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
    </>
  );
};

// The fields of the connector chosen, by how it authenticates.
export const FIELDS_OF: Record<ConnectorAuthMode, ComponentType<ConnectorFieldsProps>> = {
  harness: HarnessFields,
  credential: CredentialFields,
};
