import type { ReactNode } from 'react';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import type { SchemaControl, SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import type { CredentialIssueField, SchemeInputSpec } from '../form';

interface SchemeInputFieldProps {
  spec: SchemeInputSpec;
  label: string;
  description?: string;
  form: SchemaFields<CredentialIssueField>;
  // The input, given what ties it to its label, its description and its refusal.
  children: (control: SchemaControl) => ReactNode;
}

// An input a credential's scheme asks for (SCHEME_INPUTS), with its label and its description, named
// after the field of the body it fills: what the schema refuses of it — the account's email, a secret
// too long — is said beside it.
export const SchemeInputField = ({
  spec,
  label,
  description,
  form,
  children,
}: SchemeInputFieldProps) => (
  <SchemaField form={form} name={spec.field} label={label} description={description}>
    {children}
  </SchemaField>
);
