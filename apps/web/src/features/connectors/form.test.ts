import { describe, expect, test } from 'vitest';
import { connectorView, ROLE_CONNECTORS } from '@/mocks/fixtures/workspace';
import {
  authModeChange,
  authSchemeOf,
  emptyNewSiteOf,
  siteTrackersOf,
  soleSiteTrackerOf,
  trackerOf,
  parseNewConnector,
} from './form';

// The bodies the Connectors page sends, accepted by the contract first: a new connector or site, the
// authentication's toggle, and the trackers a site's form offers — a value the contract refuses is
// never sent, nor a throw. A credential's are the credentials feature's (credentials/form.test.ts).

describe('the other writes of the page', () => {
  test('Given a key in capitals and no name, when a new connector is parsed, then both are refused, in the order of the form', () => {
    const result = parseNewConnector({
      key: 'Sentry',
      name: '',
      url: 'https://mcp.sentry.dev/mcp',
      authScheme: 'bearer',
    });

    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['key', 'name']);
  });

  test.each([
    ['the workflow’s name as its key', 'workflow', 'https://mcp.sentry.dev/mcp', ['key']],
    ['the Runner’s name as its key', 'runner', 'https://mcp.sentry.dev/mcp', ['key']],
    ['a javascript: address', 'sentry', 'javascript:alert(1)//', ['url']],
    ['a file: address', 'sentry', 'file:///etc/passwd', ['url']],
    ['an http address of another machine', 'sentry', 'http://mcp.sentry.dev/mcp', ['url']],
    ['an http address on this machine', 'sentry', 'http://127.0.0.1:9/mcp', []],
  ])(
    'Given %s, when a new connector is parsed, then the fields the contract refuses are named',
    (_what, key, url, refused) => {
      const result = parseNewConnector({ key, name: 'Sentry', url, authScheme: 'bearer' });

      expect(result.ok ? [] : Array.from(result.invalid)).toEqual(refused);
    },
  );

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
