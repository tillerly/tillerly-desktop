import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import {
  connectorEditsChanged,
  connectorSavesOf,
  inputHintsOf,
  nothingToSave,
  primaryOf,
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

  test('Given what is typed, when the button is named, then Connect with a secret and none stored, Replace the credential over a stored one, else Save', () => {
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

  test('Given a credential stored, when its inputs are empty, then the secret shows its last characters and says why, the account its name', () => {
    expect(inputHintsOf(null).secret).toEqual({ placeholder: undefined, saysStored: false });
    expect(inputHintsOf({ hint: '••••9c9a', username: 'ada@acme.test' })).toEqual({
      username: { placeholder: 'ada@acme.test', saysStored: false },
      secret: { placeholder: '••••9c9a', saysStored: true },
      applicationKey: { placeholder: '••••', saysStored: false },
    });
  });
});
