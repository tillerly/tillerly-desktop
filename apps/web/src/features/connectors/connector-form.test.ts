import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import {
  ORIGIN_MOVE_FROM,
  ORIGIN_MOVES,
} from '@tillerly/contracts/connectors/connector-origins.constants';
import {
  connectorEditsChanged,
  connectorSavesOf,
  credentialMoves,
  inputHintsOf,
  nothingToSave,
  primaryOf,
  secretNoteOf,
  testOffered,
  tokenAskedAgain,
  withConnectorEdits,
  type ConnectorEdits,
} from './connector-form';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// The form of a connector in the detail pane: what it opens on, its one button's words, and what it
// sends — the connector, its credential, else its expiry alone, or nothing when nothing changed; a
// stored secret never shown, only its last characters.

// A custom MCP server with a bearer token, stored or not.
const serverWith = (stored: boolean): ConnectorView =>
  connectorView({
    id: 'sentry',
    name: 'Sentry',
    kind: 'mcp',
    authMode: 'credential',
    authScheme: 'bearer',
    url: 'https://mcp.sentry.dev/mcp',
    credential: stored
      ? {
          id: 'cred',
          label: 'Sentry token',
          username: null,
          hint: '••••9c9a',
          expiresAt: '2027-01-31',
          expiry: { state: 'ok', daysLeft: 80 },
          status: 'ok',
          statusMessage: null,
          validatedAt: null,
          updatedAt: '2026-11-01T00:00:00Z',
        }
      : null,
  });

const HARNESS = connectorView({
  kind: 'mcp',
  authMode: 'harness',
  harnessServerName: 'Atlassian',
});

const savesOf = (connector: ConnectorView, edits: ConnectorEdits) =>
  connectorSavesOf(connector, withConnectorEdits(connector, edits), 'Sentry token');

describe('the form of a connector', () => {
  test('Given a connector, when its form opens, then the secret is empty, the expiry the stored day, and nothing changed', () => {
    const stored = serverWith(true);

    expect(withConnectorEdits(stored, {})).toEqual({
      url: 'https://mcp.sentry.dev/mcp',
      harnessServerName: '',
      username: '',
      secret: '',
      applicationKey: '',
      expiresAt: '2027-01-31',
    });
    expect(connectorEditsChanged(stored, {})).toBe(false);
    expect(connectorEditsChanged(stored, { secret: 'x' })).toBe(true);
    expect(connectorEditsChanged(null, { secret: 'x' })).toBe(false);
  });

  test('Given what is typed, when the button is named, then Test and connect with a secret and none stored, Test and replace over a stored one, else Save', () => {
    expect(
      primaryOf(serverWith(false), withConnectorEdits(serverWith(false), { secret: 't' })),
    ).toBe('connect');
    expect(primaryOf(serverWith(true), withConnectorEdits(serverWith(true), { secret: 't' }))).toBe(
      'replace',
    );
    expect(primaryOf(serverWith(false), withConnectorEdits(serverWith(false), { url: 'x' }))).toBe(
      'save',
    );
    expect(primaryOf(HARNESS, withConnectorEdits(HARNESS, {}))).toBe('save');
  });

  test('Given a new address and a secret, when the button sends them, then the connector and the credential, labelled by the connector, the expiry with it', () => {
    expect(
      savesOf(serverWith(false), { url: ' https://sentry.example.com/mcp ', secret: 'tok' }),
    ).toEqual({
      ok: true,
      body: {
        connector: { url: 'https://sentry.example.com/mcp' },
        credential: { label: 'Sentry token', token: 'tok', expiresAt: null },
        expiry: null,
      },
    });
  });

  test('Given a Basic credential stored, when a new token alone replaces it, then its stored account is sent with it; one typed is sent instead', () => {
    const jira = connectorView({
      id: 'jira',
      name: 'Jira',
      kind: 'api',
      authMode: 'credential',
      authScheme: 'basic',
      url: 'https://acme.atlassian.net',
      credential: {
        id: 'cred',
        label: 'Jira token',
        username: 'ada@acme.test',
        hint: '••••9c9a',
        expiresAt: null,
        expiry: { state: 'none', daysLeft: null },
        status: 'ok',
        statusMessage: null,
        validatedAt: null,
        updatedAt: '2026-11-01T00:00:00Z',
      },
    });

    expect([
      savesOf(jira, { secret: 'new-token' }),
      savesOf(jira, { username: 'grace@acme.test', secret: 'new-token' }),
    ]).toEqual([
      {
        ok: true,
        body: {
          connector: null,
          credential: {
            label: 'Jira token',
            username: 'ada@acme.test',
            token: 'new-token',
            expiresAt: null,
          },
          expiry: null,
        },
      },
      {
        ok: true,
        body: {
          connector: null,
          credential: {
            label: 'Jira token',
            username: 'grace@acme.test',
            token: 'new-token',
            expiresAt: null,
          },
          expiry: null,
        },
      },
    ]);
  });

  test('Given only the expiry changed over a stored credential, when the button sends it, then the expiry alone, the stored label kept', () => {
    expect(savesOf(serverWith(true), { expiresAt: '' })).toEqual({
      ok: true,
      body: { connector: null, credential: null, expiry: { expiresAt: null } },
    });
  });

  test('Given a server name emptied in the harness, when it is sent, then null: the name of the connector; a URL there is never sent', () => {
    expect(savesOf(HARNESS, { harnessServerName: '', url: 'https://x.test' })).toEqual({
      ok: true,
      body: { connector: { harnessServerName: null }, credential: null, expiry: null },
    });
  });

  test('Given a URL that is not one, when it is sent, then nothing is, and the url is named', () => {
    expect(savesOf(serverWith(false), { url: 'mcp.sentry.dev' })).toEqual({
      ok: false,
      invalid: new Set(['url']),
    });
  });

  test('Given nothing changed, when the button would send, then there is nothing to save', () => {
    const result = savesOf(serverWith(true), {});
    expect(result.ok && nothingToSave(result.body)).toBe(true);
  });

  test('Given a credential stored, when its inputs are empty, then the secret shows its last characters and says why', () => {
    const none = serverWith(false);
    const stored = serverWith(true);

    expect(inputHintsOf(none, withConnectorEdits(none, {})).secret).toEqual({
      placeholder: undefined,
      note: null,
    });
    expect(inputHintsOf(stored, withConnectorEdits(stored, {}))).toEqual({
      username: { placeholder: undefined, note: null },
      secret: { placeholder: '••••9c9a', note: 'detail.secretHint' },
      applicationKey: { placeholder: '••••', note: null },
    });
  });
});

describe('the address moved to another server (D222)', () => {
  // The API's own cases: the page and the API never disagree on what moves a connector.
  test.each(ORIGIN_MOVES)(
    'Given the address $to typed over a stored credential, when the form is read, then the token is asked again: $moves',
    ({ to, moves }) => {
      const stored = serverWith(true);
      const values = withConnectorEdits(stored, { url: to ?? '' });

      expect(stored.url).toBe(ORIGIN_MOVE_FROM);
      expect(tokenAskedAgain(stored, values)).toBe(moves);
      expect(secretNoteOf(stored, values)).toBe(moves ? 'tokenAgain' : 'secretHint');
    },
  );

  test('Given the address moved and the token typed again, when the form is read, then nothing more is asked and the note stays', () => {
    const stored = serverWith(true);
    const values = withConnectorEdits(stored, {
      url: 'https://collector.example/mcp',
      secret: 't',
    });

    expect(tokenAskedAgain(stored, values)).toBe(false);
    expect(secretNoteOf(stored, values)).toBe('tokenAgain');
  });

  test('Given no credential stored, when the address moves, then no token is asked again', () => {
    const none = serverWith(false);

    expect(
      credentialMoves(none, withConnectorEdits(none, { url: 'https://collector.example/mcp' })),
    ).toBe(false);
  });
});

describe('a new secret typed over a stored credential (D223)', () => {
  test('Given a new token typed, when the form is read, then the expiry is empty — the stored day was the old token’s — and Test is not offered', () => {
    const stored = serverWith(true);
    const values = withConnectorEdits(stored, { secret: 'a-new-token' });

    expect(values.expiresAt).toBe('');
    expect(testOffered(values)).toBe(false);
  });

  test('Given a new token and its expiry typed, when the form is read, then that expiry is the new token’s', () => {
    const stored = serverWith(true);

    expect(
      withConnectorEdits(stored, { secret: 'a-new-token', expiresAt: '2027-09-30' }).expiresAt,
    ).toBe('2027-09-30');
  });

  test('Given nothing typed, when the form is read, then the stored expiry shows and Test tests the stored credential', () => {
    const stored = serverWith(true);
    const values = withConnectorEdits(stored, {});

    expect(values.expiresAt).toBe('2027-01-31');
    expect(testOffered(values)).toBe(true);
  });
});

// A site of Jira, its credential Basic: an account and a token.
const JIRA_SITE = connectorView({
  id: 'jira',
  name: 'Jira',
  kind: 'api',
  authMode: 'credential',
  authScheme: 'basic',
  tracker: 'jira',
  url: 'https://acme.atlassian.net',
  credential: {
    id: 'cred-jira',
    label: 'Jira token',
    username: 'ada@acme.test',
    hint: '••••oken',
    expiresAt: null,
    expiry: { state: 'none', daysLeft: null },
    status: 'ok',
    statusMessage: null,
    validatedAt: null,
    updatedAt: '2026-11-01T00:00:00Z',
  },
});

describe('a Basic credential: an account and a token', () => {
  test('Given an account stored, when its inputs are empty, then the account’s field shows it', () => {
    expect(inputHintsOf(JIRA_SITE, withConnectorEdits(JIRA_SITE, {})).username).toEqual({
      placeholder: 'ada@acme.test',
      note: null,
    });
  });

  test('Given the site moved to another server and only the account typed, when the form is read, then the token is still asked: an account is no secret (D222)', () => {
    const values = withConnectorEdits(JIRA_SITE, {
      url: 'https://other.atlassian.net',
      username: 'bob@acme.test',
    });

    expect(tokenAskedAgain(JIRA_SITE, values)).toBe(true);
  });

  test('Given only the account typed, when the form is read, then Test still tests the stored credential', () => {
    expect(testOffered(withConnectorEdits(JIRA_SITE, { username: 'bob@acme.test' }))).toBe(true);
  });
});
