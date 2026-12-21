import type { AuthScheme } from '@tillerly/contracts/connectors/connectors.types';
import type { CredentialInputBody } from '@tillerly/contracts/credentials/credentials.types';
import {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '@tillerly/contracts/credentials/credentials.validators';
import { day } from '@tillerly/ui/lib/format/format';
import { maxLengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';
import { orNull } from '@/lib/form/form';

// What a credential's forms send, for a connector or for the harness, built from what the member
// typed and accepted by the contract's own request schema before it is sent: the form refuses what
// the API would refuse with 400 REQUEST_REJECTED, and says so beside the field.
//
// The value of a date input for a stored expiry: its calendar day, never the instant.
export const dayInputOf = (iso: string | null): string => (iso === null ? '' : day(iso));

// The first day an expiry may be, as a date input's `min`: the person's today, in their own zone. The
// API refuses a day already past (EXPIRY_IN_THE_PAST).
export const earliestExpiryDay = (now: Date = new Date()): string =>
  [
    String(now.getFullYear()).padStart(4, '0'),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');

// --- A credential: added or replaced (PUT), for a connector or for the harness -------------------

export interface CredentialFormValues {
  label: string;
  username: string;
  secret: string;
  applicationKey: string;
  expiresAt: string;
}

// The inputs a scheme asks for between the label and the expiry, and the field of the body each
// one fills: what is shown and what is sent are one row, so they cannot disagree.
export type SchemeInput = 'username' | 'secret' | 'applicationKey';

type SecretField = keyof Pick<
  CredentialInputBody,
  'username' | 'token' | 'apiKey' | 'applicationKey'
>;

export interface SchemeInputSpec {
  input: SchemeInput;
  field: SecretField;
}

export const SCHEME_INPUTS: Record<AuthScheme, readonly SchemeInputSpec[]> = {
  // The username is the account email: "email:token" is the Basic auth header.
  basic: [
    { input: 'username', field: 'username' },
    { input: 'secret', field: 'token' },
  ],
  bearer: [{ input: 'secret', field: 'token' }],
  // A pair of keys: the API key is the secret its hint shows.
  key_pair: [
    { input: 'secret', field: 'apiKey' },
    { input: 'applicationKey', field: 'applicationKey' },
  ],
};

// A secret input never autofills a stored password: a stored secret never comes back.
export const SCHEME_INPUT_TYPE: Record<
  SchemeInput,
  { type: 'email' | 'password'; autoComplete: string }
> = {
  username: { type: 'email', autoComplete: 'off' },
  secret: { type: 'password', autoComplete: 'new-password' },
  applicationKey: { type: 'password', autoComplete: 'new-password' },
};

// Every secret field starts empty, whatever is stored: "unchanged" is not a value this form has.
export const emptyCredentialForm = (label: string): CredentialFormValues => ({
  label,
  username: '',
  secret: '',
  applicationKey: '',
  expiresAt: '',
});

// What the scheme fills a field of the body with: the input it asks for, else nothing.
const secretOf = (
  scheme: AuthScheme,
  values: Pick<CredentialFormValues, SchemeInput>,
  field: SecretField,
): string | undefined => {
  const spec = SCHEME_INPUTS[scheme].find((candidate) => candidate.field === field);
  return spec === undefined ? undefined : values[spec.input];
};

export const credentialBody = (
  scheme: AuthScheme,
  values: CredentialFormValues,
): CredentialInputBody => ({
  label: values.label,
  username: secretOf(scheme, values, 'username'),
  token: secretOf(scheme, values, 'token'),
  apiKey: secretOf(scheme, values, 'apiKey'),
  applicationKey: secretOf(scheme, values, 'applicationKey'),
  expiresAt: orNull(values.expiresAt),
});

export const parseCredentialForm = (
  scheme: AuthScheme,
  values: CredentialFormValues,
): FormResult<CredentialInputBody> =>
  parseWith(credentialInputBodySchema, credentialBody(scheme, values));

// --- A credential's expiry, changed alone (PATCH): no test, the secret untouched ------------------

const expiryChangeSchema = credentialUpdateBodySchema.pick({ expiresAt: true }).required();

export const parseExpiryChange = (expiresAt: string): FormResult<{ expiresAt: string | null }> =>
  parseWith(expiryChangeSchema, { expiresAt: orNull(expiresAt) });

// --- What a refused field of a credential needs, said beside it, with the schema's own bounds ----

// The fields of a credential the schemas can refuse: a secret by its length alone — what each scheme
// requires of it is the API's rule (TOKEN_REQUIRED, KEY_PAIR_NEEDS_BOTH_KEYS), answered as a refusal
// of the save.
export type CredentialIssueField = 'label' | SecretField | 'expiresAt';

// What a secret too long needs, whichever field of the scheme it fills.
const SECRET_ISSUE: FieldIssue = {
  key: 'credentials:invalid.secret',
  values: maxLengthOf(credentialInputBodySchema.shape.token.unwrap()),
};

export const CREDENTIAL_ISSUES: Record<CredentialIssueField, FieldIssue> = {
  label: {
    key: 'credentials:invalid.label',
    values: maxLengthOf(credentialInputBodySchema.shape.label),
  },
  username: {
    key: 'credentials:invalid.username',
    values: maxLengthOf(credentialInputBodySchema.shape.username.unwrap()),
  },
  token: SECRET_ISSUE,
  apiKey: SECRET_ISSUE,
  applicationKey: SECRET_ISSUE,
  expiresAt: { key: 'credentials:invalid.expiresAt' },
};
