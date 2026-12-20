import type { AuthScheme } from '@tillerly/contracts/connectors/connectors.types';
import type { CredentialInputBody } from '@tillerly/contracts/credentials/credentials.types';
import { EXPIRING_WITHIN_DAYS } from '@tillerly/contracts/credentials/credentials.constants';
import { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { Button } from '@tillerly/ui/atoms/button';
import { Field, FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { refusalOf } from '@tillerly/ui/lib/form/form';
import {
  type CredentialFormValues,
  emptyCredentialForm,
  CREDENTIAL_ISSUES,
  earliestExpiryDay,
  type CredentialIssueField,
  parseCredentialForm,
  SCHEME_INPUT_TYPE,
  SCHEME_INPUTS,
  type SchemeInput,
} from '../form';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { withField } from '@/lib/form/use-edits';
import { AUTH_SCHEME } from '../labels';
import { SchemeInputField } from './SchemeInputField';

interface CredentialFormProps {
  scheme: AuthScheme;
  // What names the credential: the connector's or the harness's own words, never asked.
  defaultLabel: string;
  // The words of the caller where its credential is not a connector's: the harness's API key.
  usernameLabel?: string;
  secretLabel?: string;
  expiryHint?: string;
  // An expiry the member knows; the harness's API key has none to ask.
  expires?: boolean;
  busy: boolean;
  // The refusal of the save, shown beside the form, and how it is forgotten once a field is edited or
  // the form refuses the next submit while it stands (the save's `reset`).
  error: Error | null;
  forgetError: () => void;
  onSubmit: (input: CredentialInputBody) => void;
  // Without it, there is no stored credential to go back to.
  onCancel?: () => void;
}

interface ExpiryFieldProps {
  shown: boolean;
  hint: string;
  value: string;
  form: SchemaFields<CredentialIssueField>;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

const ExpiryField = ({ shown, hint, value, form, onChange }: ExpiryFieldProps) => {
  const { t } = useTranslation('credentials');
  if (!shown) {
    return null;
  }
  return (
    <SchemaField form={form} name="expiresAt" label={t('form.expiresOn')} description={hint}>
      {(control) => (
        <Input
          id={control.id}
          name={control.name}
          type="date"
          min={earliestExpiryDay()}
          value={value}
          onChange={onChange}
          aria-invalid={control.invalid}
          aria-describedby={control.describedBy}
        />
      )}
    </SchemaField>
  );
};

const CancelButton = ({ onCancel }: { onCancel: (() => void) | undefined }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  if (onCancel === undefined) {
    return null;
  }
  return (
    <Button type="button" variant="outline" onClick={onCancel}>
      {t('cancel')}
    </Button>
  );
};

// Adds or replaces a credential. The secret never comes back from the API, only its last
// characters: every secret field starts empty, and the body is the contract's, checked before it
// is sent. Its label is the caller's (the connector's name), never a field.
export const CredentialForm = ({
  scheme,
  defaultLabel,
  usernameLabel,
  secretLabel,
  expiryHint,
  expires = true,
  busy,
  error,
  forgetError,
  onSubmit: onSubmitBody,
  onCancel,
}: CredentialFormProps) => {
  const { t } = useTranslation('credentials');
  const [values, setValues] = useState<CredentialFormValues>(() =>
    emptyCredentialForm(defaultLabel),
  );
  const form = useSchemaForm(
    () => parseCredentialForm(scheme, values),
    onSubmitBody,
    CREDENTIAL_ISSUES,
    refusalOf(error, forgetError),
  );
  const inputLabels: Record<SchemeInput, string> = {
    username: usernameLabel ?? t('form.accountEmail'),
    secret: secretLabel ?? t(AUTH_SCHEME[scheme].secret),
    applicationKey: t('form.applicationKey'),
  };

  const set = (input: keyof CredentialFormValues) => (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    setValues((current) => withField(current, input, value));
  };

  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit}>
      <FieldGroup>
        <div className="grid gap-4 md:grid-cols-2">
          {SCHEME_INPUTS[scheme].map((spec) => (
            <SchemeInputField
              key={spec.input}
              spec={spec}
              label={inputLabels[spec.input]}
              form={form}
            >
              {(control) => (
                <Input
                  id={control.id}
                  name={control.name}
                  type={SCHEME_INPUT_TYPE[spec.input].type}
                  value={values[spec.input]}
                  onChange={set(spec.input)}
                  required
                  autoComplete={SCHEME_INPUT_TYPE[spec.input].autoComplete}
                  aria-invalid={control.invalid}
                  aria-describedby={control.describedBy}
                />
              )}
            </SchemeInputField>
          ))}
          <ExpiryField
            shown={expires}
            hint={expiryHint ?? t('form.expiryHint', { count: EXPIRING_WITHIN_DAYS })}
            value={values.expiresAt}
            form={form}
            onChange={set('expiresAt')}
          />
        </div>
        <ErrorNotice error={error} />
        <Field orientation="horizontal">
          <BusyButton type="submit" busy={busy}>
            {t(busy ? 'form.saving' : 'form.save')}
          </BusyButton>
          <CancelButton onCancel={onCancel} />
        </Field>
      </FieldGroup>
    </form>
  );
};
