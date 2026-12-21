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
import { maxLengthOf } from '@tillerly/ui/lib/form/bounds';
import { optionOf, parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { CREDENTIAL_ISSUES, type CredentialIssueField } from '@/features/credentials';
import { soleOptionOf } from '@/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// --- A connector: added (POST) or changed (PATCH) ------------------------------------------------

// What the forms of the feature send, built from what the member typed and accepted by the
// contract's own request schema before it is sent: the form refuses what the API would refuse
// with 400 REQUEST_REJECTED, and says so beside the field. A credential's own are the credentials
// feature's.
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

// Every field the schemas can refuse from what the forms let the member type: a connector's, and
// those of its credential, which the credentials feature says (CREDENTIAL_ISSUES).
export type IssueField = CredentialIssueField | 'key' | 'name' | 'url' | 'harnessServerName';

export const FIELD_ISSUES: Record<IssueField, FieldIssue> = {
  label: CREDENTIAL_ISSUES.label,
  username: CREDENTIAL_ISSUES.username,
  token: CREDENTIAL_ISSUES.token,
  apiKey: CREDENTIAL_ISSUES.apiKey,
  applicationKey: CREDENTIAL_ISSUES.applicationKey,
  expiresAt: CREDENTIAL_ISSUES.expiresAt,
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
