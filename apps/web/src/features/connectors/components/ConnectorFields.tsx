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
import { urlFieldOf, type UrlField as UrlFieldSpec, type UrlFieldKind } from '../connector-card';
import { credentialHelpOf, harnessHelpOf } from '../connector-help';
import { inputHintsOf, type ConnectorFormValues } from '../connector-form';
import type { ConnectorsKey } from '../labels';
import { type IssueField } from '../form';
import { useHarnessAccount } from '../harness-account';
import { ConnectorHelp } from './ConnectorHelp';
import {
  AUTH_SCHEME,
  earliestExpiryDay,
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

// The URL field of one way, beside the connector's fields.
type UrlFieldProps<K extends UrlFieldKind> = ConnectorFieldsProps & { field: UrlFieldSpec<K> };

// Where it answers, edited here: its example the placeholder.
const EditedUrl = ({ values, form, onChange, field }: UrlFieldProps<'edited'>) => {
  const { t } = useTranslation('connectors');
  return (
    <SchemaField form={form} name="url" label={t(field.label)}>
      {(control) => (
        <Input
          id={control.id}
          name={control.name}
          value={values.url}
          onChange={(event) => onChange('url')(event.target.value)}
          placeholder={field.words && t(field.words)}
          aria-invalid={control.invalid}
          aria-describedby={control.describedBy}
        />
      )}
    </SchemaField>
  );
};

// The hosted service it is, read-only: a server of one's own is not supported yet.
const HostedUrl = ({ connector, form, field }: UrlFieldProps<'hosted'>) => {
  const { t } = useTranslation('connectors');
  const host = t(field.words);
  return (
    <SchemaField
      form={form}
      name="url"
      label={t(field.label)}
      description={t('card.url.hostedOnly', { host, name: connector.name })}
    >
      {(control) => (
        <Input
          id={control.id}
          name={control.name}
          value={host}
          readOnly
          aria-describedby={control.describedBy}
        />
      )}
    </SchemaField>
  );
};

const URL_FIELDS: { [K in UrlFieldKind]: ComponentType<UrlFieldProps<K>> } = {
  edited: EditedUrl,
  hosted: HostedUrl,
};

// The field of its way, drawn: the table read by the field's own kind.
const ShownUrl = <K extends UrlFieldKind>({
  field,
  connector,
  values,
  form,
  onChange,
}: UrlFieldProps<K>) => {
  const Shown: ComponentType<UrlFieldProps<K>> = URL_FIELDS[field.kind];
  return (
    <Shown connector={connector} values={values} form={form} onChange={onChange} field={field} />
  );
};

// Where it answers, for the connectors that show it: edited here, or the hosted service read-only;
// none for the others.
const UrlField = ({ connector, values, form, onChange }: ConnectorFieldsProps) => {
  const field = urlFieldOf(connector);
  if (field === null) {
    return null;
  }
  return (
    <ShownUrl connector={connector} values={values} form={form} onChange={onChange} field={field} />
  );
};

// A credential stored here: how to create it, its address, the inputs its scheme asks for — always
// empty, the stored secret's last characters as the placeholder —, and its expiry.
const CredentialFields = ({ connector, values, form, onChange }: ConnectorFieldsProps) => {
  const { t } = useTranslation(['connectors', 'credentials']);
  const hints = inputHintsOf(connector, values);
  const noteText = (note: ConnectorsKey | null): string | undefined =>
    note === null ? undefined : t(note);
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
          description={noteText(hints[spec.input].note)}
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
            min={earliestExpiryDay()}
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
