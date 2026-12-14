import type { ComponentType, ReactNode } from 'react';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import type { SchemaControl, SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import type { CredentialIssueField, SchemeInput, SchemeInputSpec } from '../form';

interface SchemeInputFieldProps {
  spec: SchemeInputSpec;
  label: string;
  description?: string;
  form: SchemaFields<CredentialIssueField>;
  // The input, given what ties it to its label, its description and its refusal.
  children: (control: SchemaControl) => ReactNode;
}

// The account's email: the schema bounds it, and says so beside it.
const UsernameField = ({ label, description, form, children }: SchemeInputFieldProps) => (
  <SchemaField form={form} name="username" label={label} description={description}>
    {children}
  </SchemaField>
);

// A secret: any string to the schema — what a scheme requires of it is the API's rule, a refusal of
// the save —, so nothing is said beside it.
const SecretField = ({ spec, label, description, children }: SchemeInputFieldProps) => (
  <FormField label={label} description={description}>
    {(id, describedBy) => children({ id, name: spec.field, invalid: false, describedBy })}
  </FormField>
);

const FIELD_OF: Record<SchemeInput, ComponentType<SchemeInputFieldProps>> = {
  username: UsernameField,
  secret: SecretField,
  applicationKey: SecretField,
};

// An input a credential's scheme asks for (SCHEME_INPUTS), with its label and its description: the
// account's email said beside it while the schema refuses it; a secret, which the schema refuses
// none of, never.
export const SchemeInputField = ({
  spec,
  label,
  description,
  form,
  children,
}: SchemeInputFieldProps) => {
  const Field = FIELD_OF[spec.input];
  return (
    <Field spec={spec} label={label} description={description} form={form}>
      {children}
    </Field>
  );
};
