import { describe, expect, test } from 'vitest';
import { connectorView, ROLE_CONNECTORS } from '@/mocks/fixtures/workspace';
import {
  authModeChange,
  authSchemeOf,
  emptyNewSiteOf,
  siteTrackersOf,
  soleSiteTrackerOf,
  trackerOf,
  credentialBody,
  parseCredentialForm,
  parseExpiryChange,
  parseNewConnector,
  type CredentialFormValues,
} from './form';

// The bodies the Connectors page sends, accepted by the contract first: a credential by its scheme,
// its expiry, a new connector or site, the authentication's toggle, and the trackers a site's form
// offers — a value the contract refuses is never sent, nor a throw.

// A credential form filled in: its label and its expiry as given.
const filledWith = ({
  label = 'Bitbucket token',
  expiresAt = '2027-03-31',
}: Partial<Pick<CredentialFormValues, 'label' | 'expiresAt'>> = {}): CredentialFormValues => ({
  label,
  username: 'you@acme.com',
  secret: 'ATATT3xFfGF0kq9',
  applicationKey: 'dd-app-7c1e',
  expiresAt,
});

const filled = filledWith();

describe('credentialBody', () => {
  test('Given a Basic credential, when its body is built, then it sends the account email as username and the token', () => {
    expect(credentialBody('basic', filled)).toEqual({
      label: 'Bitbucket token',
      username: 'you@acme.com',
      token: 'ATATT3xFfGF0kq9',
      expiresAt: '2027-03-31',
    });
  });

  test('Given a bearer token, when its body is built, then no username is sent, not even an empty one', () => {
    expect(credentialBody('bearer', filled)).toEqual({
      label: 'Bitbucket token',
      token: 'ATATT3xFfGF0kq9',
      expiresAt: '2027-03-31',
    });
  });

  test('Given a key pair, when the body is built, then the secret is the API key with its application key, and no token', () => {
    expect(credentialBody('key_pair', filled)).toEqual({
      label: 'Bitbucket token',
      apiKey: 'ATATT3xFfGF0kq9',
      applicationKey: 'dd-app-7c1e',
      expiresAt: '2027-03-31',
    });
  });

  test('Given no expiry day, when the body is built, then the expiry is null: no date set', () => {
    expect(credentialBody('bearer', filledWith({ expiresAt: '' })).expiresAt).toBeNull();
  });
});

describe('parseCredentialForm', () => {
  test('Given a label of spaces, when the form is parsed, then the contract refuses the label and nothing is sent', () => {
    expect(parseCredentialForm('basic', filledWith({ label: '   ' }))).toEqual({
      ok: false,
      invalid: new Set(['label']),
    });
  });

  test('Given a label longer than the contract allows, when parsed, then the label is refused', () => {
    expect(parseCredentialForm('bearer', filledWith({ label: 'x'.repeat(101) }))).toEqual({
      ok: false,
      invalid: new Set(['label']),
    });
  });

  test('Given a filled form, when parsed, then the body is the trimmed one the API stores', () => {
    expect(parseCredentialForm('bearer', filledWith({ label: '  Anthropic API key ' }))).toEqual({
      ok: true,
      body: { label: 'Anthropic API key', token: 'ATATT3xFfGF0kq9', expiresAt: '2027-03-31' },
    });
  });
});

describe('the other writes of the page', () => {
  test('Given an emptied expiry, when the change is parsed, then it removes the date', () => {
    expect(parseExpiryChange('')).toEqual({ ok: true, body: { expiresAt: null } });
  });

  test('Given a key in capitals and no name, when a new connector is parsed, then both are refused, in the order of the form', () => {
    const result = parseNewConnector({
      key: 'Sentry',
      name: '',
      url: 'https://mcp.sentry.dev/mcp',
      authScheme: 'bearer',
    });

    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['key', 'name']);
  });

  test('Given a valid server, when a new connector is parsed, then it is sent with the empty description the Add form has no field for', () => {
    expect(
      parseNewConnector({
        key: 'sentry',
        name: 'Sentry',
        url: 'https://mcp.sentry.dev/mcp',
        authScheme: 'bearer',
      }),
    ).toEqual({
      ok: true,
      body: {
        key: 'sentry',
        name: 'Sentry',
        description: '',
        url: 'https://mcp.sentry.dev/mcp',
        authScheme: 'bearer',
      },
    });
  });

  test('Given the pressed mode pressed again, when the toggle answers, then nothing changes', () => {
    expect([authModeChange(''), authModeChange('credential')]).toEqual([
      null,
      { authMode: 'credential' },
    ]);
  });
});

// The trackers the API's catalogue brings, as a site's form offers them.
const TRACKERS = [
  { kind: 'jira', name: 'Jira' },
  { kind: 'issues', name: 'Issues' },
];

describe('the selects of the Add forms', () => {
  test('Given a scheme or a tracker the contract offers, when it is chosen, then it is taken; one it does not offer keeps the current one, never a throw', () => {
    expect([authSchemeOf('basic', 'bearer'), authSchemeOf('oauth', 'bearer')]).toEqual([
      'basic',
      'bearer',
    ]);
    expect(trackerOf(TRACKERS, 'linear', 'jira')).toBe('jira');
    expect(trackerOf(TRACKERS, 'issues', 'jira')).toBe('issues');
  });

  test('Given a new site, when its form opens, then it is of the first tracker the API lists', () => {
    expect(emptyNewSiteOf(TRACKERS).tracker).toBe('jira');
  });
});

describe('siteTrackersOf', () => {
  test("Given the API's connectors, when the trackers of a site are listed, then they are the built-in connectors' trackers, each once, named as the API names them", () => {
    const issues = connectorView({
      id: 'connector-issues',
      key: 'issues',
      name: 'Issues',
      tracker: 'issues',
      roles: ['tickets'],
      group: 'tickets',
    });

    const trackers = siteTrackersOf(ROLE_CONNECTORS.concat([issues]));

    // The site added by hand is of a tracker listed already; the other connectors are of none.
    expect(trackers).toEqual(TRACKERS);
    expect(soleSiteTrackerOf(trackers)).toBeNull();
    expect(soleSiteTrackerOf(siteTrackersOf(ROLE_CONNECTORS))).toEqual(TRACKERS[0]);
  });
});
