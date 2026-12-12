import type {
  AuthScheme,
  ConnectorView,
  CreateConnectorBody,
  UpdateConnectorBody,
} from '@tillerly/contracts/connectors/connectors.types';
import {
  authSchemeSchema,
  connectorAuthModeSchema,
  createConnectorBodySchema,
  updateConnectorBodySchema,
} from '@tillerly/contracts/connectors/connectors.validators';
import type { TrackerKind } from '@tillerly/contracts/connectors/trackers/trackers.types';
import type { CredentialInputBody } from '@tillerly/contracts/credentials/credentials.types';
import {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '@tillerly/contracts/credentials/credentials.validators';
import { day } from '@tillerly/ui/lib/format/format';
import { maxLengthOf } from '@/lib/form/bounds';
import { optionOf, orNull, parseWith, soleOptionOf, type FormResult } from '@/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/molecules/field-issues';

// What the forms of the feature send, built from what the member typed and accepted by the
// contract's own request schema before it is sent: the form refuses what the API would refuse
// with 400 REQUEST_REJECTED, and says so beside the field.
//
// The value of a date input for a stored expiry: its calendar day, never the instant.
export const dayInputOf = (iso: string | null): string => (iso === null ? '' : day(iso));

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

// --- A connector: added (POST) or changed (PATCH) ------------------------------------------------

export interface NewConnectorValues {
  key: string;
  name: string;
  url: string;
  authScheme: AuthScheme;
}

export const DEFAULT_AUTH_SCHEME: AuthScheme = 'bearer';

export const EMPTY_NEW_CONNECTOR: NewConnectorValues = {
  key: '',
  name: '',
  url: '',
  authScheme: DEFAULT_AUTH_SCHEME,
};

// After an add, the next server starts blank, with the scheme the member last picked.
export const clearedNewConnector = (values: NewConnectorValues): NewConnectorValues => ({
  key: EMPTY_NEW_CONNECTOR.key,
  name: EMPTY_NEW_CONNECTOR.name,
  url: EMPTY_NEW_CONNECTOR.url,
  authScheme: values.authScheme,
});

// The select offers the contract's schemes only: a value it does not offer keeps the current one.
export const authSchemeOf = (value: string, current: AuthScheme): AuthScheme =>
  optionOf(authSchemeSchema.options, value, current);

// The Add form has no description field: the API's default, sent as it.
export const parseNewConnector = (values: NewConnectorValues): FormResult<CreateConnectorBody> =>
  parseWith(createConnectorBodySchema, {
    key: values.key,
    name: values.name,
    url: values.url,
    authScheme: values.authScheme,
    description: '',
  });

// A site of a tracker: its key, its name, its URL, and the tracker. Its credential is an account's
// email and token, sent as Basic auth, as the built-in Jira connector's.
export interface NewSiteValues {
  key: string;
  name: string;
  url: string;
  tracker: TrackerKind;
}

export const SITE_AUTH_SCHEME: AuthScheme = 'basic';

// A tracker a site can be of: its kind, and the name its built-in connector has, as the API answers
// it — a product's name, no word of the bundle.
export interface SiteTracker {
  kind: TrackerKind;
  name: string;
}

// The trackers a site can be of: those of the built-in connectors, which the API's plug-ins bring,
// each once, in the catalogue's order. The dashboard lists none of its own.
export const siteTrackersOf = (connectors: readonly ConnectorView[] = []): SiteTracker[] =>
  connectors
    .filter((connector) => connector.builtIn)
    .flatMap(({ tracker, name }) => (tracker === null ? [] : [{ kind: tracker, name }]))
    .filter(
      (tracker, index, all) => all.findIndex((other) => other.kind === tracker.kind) === index,
    );

// A new site is of the first tracker the API brings, until another is chosen.
export const emptyNewSiteOf = (trackers: readonly SiteTracker[]): NewSiteValues => ({
  key: '',
  name: '',
  url: '',
  tracker: trackers[0]?.kind ?? '',
});

// The tracker of a new site, when the API reads only one: the form asks none.
export const soleSiteTrackerOf = (trackers: readonly SiteTracker[]): SiteTracker | null =>
  soleOptionOf(trackers);

export const trackerOf = (
  trackers: readonly SiteTracker[],
  value: string,
  current: TrackerKind,
): TrackerKind =>
  optionOf(
    trackers.map((tracker) => tracker.kind),
    value,
    current,
  );

export const parseNewSite = (values: NewSiteValues): FormResult<CreateConnectorBody> =>
  parseWith(createConnectorBodySchema, {
    key: values.key,
    name: values.name,
    url: values.url,
    tracker: values.tracker,
    description: '',
    authScheme: SITE_AUTH_SCHEME,
  });

// The toggle answers '' when its pressed item is pressed again: that changes nothing.
export const authModeChange = (value: string): UpdateConnectorBody | null => {
  const parsed = connectorAuthModeSchema.safeParse(value);
  return parsed.success ? { authMode: parsed.data } : null;
};

// --- What a refused field needs, said beside it, with the schema's own bounds --------------------

// A string schema's maximum length, as the sentences state it: none is no bound.
// Every field the schemas can refuse from what the forms let the member type. The secrets are
// not here: the schema reads them as any string, and what each scheme requires of them is the
// API's rule (TOKEN_REQUIRED, KEY_PAIR_NEEDS_BOTH_KEYS), answered as a refusal of the save.
export type IssueField =
  'label' | 'username' | 'expiresAt' | 'key' | 'name' | 'url' | 'harnessServerName';

export const FIELD_ISSUES: Record<IssueField, FieldIssue> = {
  label: {
    key: 'connectors:invalid.label',
    values: maxLengthOf(credentialInputBodySchema.shape.label),
  },
  username: {
    key: 'connectors:invalid.username',
    values: maxLengthOf(credentialInputBodySchema.shape.username.unwrap()),
  },
  expiresAt: { key: 'connectors:invalid.expiresAt' },
  key: { key: 'connectors:invalid.key' },
  name: {
    key: 'connectors:invalid.name',
    values: maxLengthOf(createConnectorBodySchema.shape.name),
  },
  url: { key: 'connectors:invalid.url' },
  harnessServerName: {
    key: 'connectors:invalid.harnessServerName',
    values: maxLengthOf(updateConnectorBodySchema.shape.harnessServerName.unwrap().unwrap()),
  },
};
