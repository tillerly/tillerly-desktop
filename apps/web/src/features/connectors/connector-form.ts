import type {
  UpdateConnectorBody,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import type {
  CredentialInputBody,
  CredentialUpdateBody,
} from '@tillerly/contracts/credentials/credentials.types';
import { updateConnectorBodySchema } from '@tillerly/contracts/connectors/connectors.validators';
import {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '@tillerly/contracts/credentials/credentials.validators';
import type { z } from 'zod';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { inputValueOf, orNull } from '@/lib/form/form';
import { urlEdited } from './connector-card';
import { SECRET_NOTE_LABEL, type ConnectorsKey } from './labels';
import {
  credentialBody,
  dayInputOf,
  SCHEME_INPUTS,
  type SchemeInput,
} from '@/features/credentials';

// The form of the connector chosen, in the detail pane: its address and its credential, or
// its server name in the harness, sent together by the footer's one button.
export interface ConnectorFormValues {
  url: string;
  harnessServerName: string;
  // The credential's inputs: always empty — a stored secret never comes back.
  username: string;
  secret: string;
  applicationKey: string;
  expiresAt: string;
}

export type ConnectorEdits = Partial<ConnectorFormValues>;

export const connectorFormOf = ({
  url,
  harnessServerName,
  credential,
}: Pick<ConnectorView, 'url' | 'harnessServerName' | 'credential'>): ConnectorFormValues => ({
  url: inputValueOf(url),
  harnessServerName: inputValueOf(harnessServerName),
  username: '',
  secret: '',
  applicationKey: '',
  expiresAt: dayInputOf(credential?.expiresAt ?? null),
});

const editOr = <T>(edit: T | undefined, saved: T): T => (edit === undefined ? saved : edit);

// The inputs that hold a secret — a token, an API key —: the account alone (Basic's username) is none.
const SECRET_INPUTS = ['secret', 'applicationKey'] as const;

// Whether a new secret is typed, in the form or in its edits: the account alone is none.
const newSecretIn = (typed: Partial<Record<(typeof SECRET_INPUTS)[number], string>>): boolean =>
  SECRET_INPUTS.some((input) => (typed[input] ?? '') !== '');

// The connector as its form shows it, each field the member's edit when there is one. A new secret
// empties the expiry, the stored day being the old token's: the new one's is asked again (D223).
export const withConnectorEdits = (
  connector: ConnectorView,
  edits: ConnectorEdits,
): ConnectorFormValues => {
  const saved = connectorFormOf(connector);
  const expiry = newSecretIn(edits) ? '' : saved.expiresAt;
  return {
    url: editOr(edits.url, saved.url),
    harnessServerName: editOr(edits.harnessServerName, saved.harnessServerName),
    username: editOr(edits.username, saved.username),
    secret: editOr(edits.secret, saved.secret),
    applicationKey: editOr(edits.applicationKey, saved.applicationKey),
    expiresAt: editOr(edits.expiresAt, expiry),
  };
};

const FORM_FIELDS: readonly (keyof ConnectorFormValues)[] = [
  'url',
  'harnessServerName',
  'username',
  'secret',
  'applicationKey',
  'expiresAt',
];

// Whether the form says something the connector does not: there is something to save, Discard has
// something to discard, and leaving asks first.
export const connectorFormChanged = (
  connector: ConnectorView,
  values: ConnectorFormValues,
): boolean => {
  const saved = connectorFormOf(connector);
  return FORM_FIELDS.some((field) => saved[field] !== values[field]);
};

export const connectorEditsChanged = (
  connector: ConnectorView | null,
  edits: ConnectorEdits,
): boolean =>
  connector !== null && connectorFormChanged(connector, withConnectorEdits(connector, edits));

// A secret typed: the credential is stored, or replaced, and tested.
export const secretTyped = (
  { authScheme }: Pick<ConnectorView, 'authScheme'>,
  values: ConnectorFormValues,
): boolean => SCHEME_INPUTS[authScheme].some(({ input }) => values[input] !== '');

// An address's origin — scheme, host, port —; none for no address or one that does not parse.
const originOf = (url: string): string | null => URL.parse(url.trim())?.origin ?? null;

// Whether the address typed moves the connector to another server while a credential is stored: the
// API then deletes it with the move, never sending it to the new address (D222). A path changed alone
// keeps it.
export const credentialMoves = (connector: ConnectorView, values: ConnectorFormValues): boolean =>
  connector.credential !== null &&
  connector.authMode === 'credential' &&
  urlEdited(connector) &&
  originOf(values.url) !== originOf(connectorFormOf(connector).url);

// The token asked again: the address moves to another server and none is typed, so that the save does
// not leave the connector with none.
export const tokenAskedAgain = (connector: ConnectorView, values: ConnectorFormValues): boolean =>
  credentialMoves(connector, values) && !newSecretIn(values);

// What the secret's field says under it: that the token is asked again, once the address moves
// (D222); that the stored one is never shown again; or nothing, with none stored.
export type SecretNote = 'tokenAgain' | 'secretHint';

export const secretNoteOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
): SecretNote | null => {
  if (credentialMoves(connector, values)) {
    return 'tokenAgain';
  }
  return connector.credential === null ? null : 'secretHint';
};

// Whether Test is offered: it tests the stored credential, so not while a new one is typed — the
// footer's button tests that one before it is stored (D223).
export const testOffered = (values: ConnectorFormValues): boolean => !newSecretIn(values);

// What the footer's button says: once a secret is typed, Test and connect while none is stored, else
// Test and replace; Save for anything else.
export type PrimaryAction = 'connect' | 'replace' | 'save';

export const primaryOf = (connector: ConnectorView, values: ConnectorFormValues): PrimaryAction => {
  if (connector.authMode === 'harness' || !secretTyped(connector, values)) {
    return 'save';
  }
  return connector.credential === null ? 'connect' : 'replace';
};

// What the button sends, in order: the connector first — a credential is tested on its new address —,
// then the credential stored or replaced, else its expiry alone. Each part only when it changed.
export interface ConnectorSaves {
  connector: UpdateConnectorBody | null;
  credential: CredentialInputBody | null;
  expiry: CredentialUpdateBody | null;
}

// A field of the connector sent: its value trimmed, null when emptied; nothing when it is not shown
// or did not change.
const fieldChangeOf = (shown: boolean, value: string, saved: string): string | null | undefined =>
  shown && value !== saved ? orNull(value.trim()) : undefined;

const connectorChangeOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
): UpdateConnectorBody | null => {
  const saved = connectorFormOf(connector);
  const credential = connector.authMode === 'credential';
  const url = fieldChangeOf(credential && urlEdited(connector), values.url, saved.url);
  const harnessServerName = fieldChangeOf(
    !credential,
    values.harnessServerName,
    saved.harnessServerName,
  );
  if (url === undefined && harnessServerName === undefined) {
    return null;
  }
  return { url, harnessServerName };
};

// The account of a credential replaced: the one typed, else the stored one its field shows — a new
// token alone keeps its account.
const usernameOf = (connector: ConnectorView, values: ConnectorFormValues): string =>
  values.username === '' ? (connector.credential?.username ?? '') : values.username;

const credentialOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
  label: string,
): CredentialInputBody | null => {
  if (connector.authMode === 'harness' || !secretTyped(connector, values)) {
    return null;
  }
  return credentialBody(connector.authScheme, {
    label: connector.credential?.label ?? label,
    username: usernameOf(connector, values),
    secret: values.secret,
    applicationKey: values.applicationKey,
    expiresAt: values.expiresAt,
  });
};

const expiryOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
): CredentialUpdateBody | null => {
  const unchanged = values.expiresAt === connectorFormOf(connector).expiresAt;
  if (connector.credential === null || secretTyped(connector, values) || unchanged) {
    return null;
  }
  return { expiresAt: orNull(values.expiresAt) };
};

// A part that changed, parsed by the contract's own schema; one that did not, nothing to parse.
const parsedPart = <T>(schema: z.ZodType<T>, body: T | null): FormResult<T | null> =>
  body === null ? { ok: true, body: null } : parseWith(schema, body);

const invalidOf = <T>(part: FormResult<T>): string[] => (part.ok ? [] : Array.from(part.invalid));

// Each part parsed first: a field the contract refuses is named, and nothing is sent. `label` names
// a new credential: the connector's, never asked.
export const connectorSavesOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
  label: string,
): FormResult<ConnectorSaves> => {
  const change = parsedPart(updateConnectorBodySchema, connectorChangeOf(connector, values));
  const credential = parsedPart(credentialInputBodySchema, credentialOf(connector, values, label));
  const expiry = parsedPart(credentialUpdateBodySchema, expiryOf(connector, values));
  if (!change.ok || !credential.ok || !expiry.ok) {
    return {
      ok: false,
      invalid: new Set(invalidOf(change).concat(invalidOf(credential), invalidOf(expiry))),
    };
  }
  return {
    ok: true,
    body: { connector: change.body, credential: credential.body, expiry: expiry.body },
  };
};

// Nothing changed that the button would send.
export const nothingToSave = ({ connector, credential, expiry }: ConnectorSaves): boolean =>
  connector === null && credential === null && expiry === null;

// What the secret's field says under it, as a key of the bundle (SECRET_NOTE_LABEL).
const secretNoteKeyOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
): ConnectorsKey | null => {
  const note = secretNoteOf(connector, values);
  return note === null ? null : SECRET_NOTE_LABEL[note];
};

// What a credential input shows while it is empty: the stored secret's last characters, the
// account it names; and what the secret's field says under it (`secretNoteOf`).
export interface InputHint {
  placeholder: string | undefined;
  // The key of what its field says under it; none for nothing.
  note: ConnectorsKey | null;
}

export const inputHintsOf = (
  connector: ConnectorView,
  values: ConnectorFormValues,
): Record<SchemeInput, InputHint> => {
  const credential = connector.credential;
  return {
    username: { placeholder: credential?.username ?? undefined, note: null },
    secret: { placeholder: credential?.hint, note: secretNoteKeyOf(connector, values) },
    applicationKey: { placeholder: credential === null ? undefined : '••••', note: null },
  };
};
