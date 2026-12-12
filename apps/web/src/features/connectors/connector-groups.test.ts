import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import { firstConnectorOf, groupsOf } from './connector-groups';

// Proves the groups of the Connectors page in the contract's order, each in the API's order, an
// empty one left out, and the first connector: the first that blocks runs, else the first
// listed, else none.
const JIRA = connectorView({ id: 'jira', name: 'Jira', group: 'tickets' });
const SLACK = connectorView({ id: 'slack', name: 'Slack', group: 'other' });
const BITBUCKET = connectorView({ id: 'bitbucket', name: 'Bitbucket', group: 'code_host' });
const REFUSED = connectorView({
  id: 'datadog',
  name: 'Datadog',
  group: 'logs',
  authMode: 'credential',
  credential: {
    id: 'cred',
    label: 'Datadog token',
    username: null,
    hint: '••••',
    expiresAt: null,
    expiry: { state: 'none', daysLeft: null },
    status: 'error',
    statusMessage: null,
    validatedAt: null,
    updatedAt: '2026-11-12T08:58:00Z',
  },
});

describe('groupsOf', () => {
  test("Given connectors of some groups, when they are grouped, then the groups follow the contract's order, each in the API's order, and an empty one is left out", () => {
    expect(
      groupsOf([SLACK, BITBUCKET, JIRA]).map(({ group, connectors }) => [
        group,
        connectors.map((connector) => connector.id),
      ]),
    ).toEqual([
      ['tickets', ['jira']],
      ['code_host', ['bitbucket']],
      ['other', ['slack']],
    ]);
  });
});

describe('firstConnectorOf', () => {
  test('Given the connectors, when the page opens on none, then the first that blocks runs, else the first listed, else none', () => {
    expect(firstConnectorOf([SLACK, REFUSED, JIRA])?.id).toBe('datadog');
    expect(firstConnectorOf([SLACK, BITBUCKET, JIRA])?.id).toBe('jira');
    expect(firstConnectorOf([])).toBeNull();
  });
});
