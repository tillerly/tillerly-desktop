import { describe, expect, test } from 'vitest';
import { ROLE_CONNECTORS } from '@/mocks/fixtures/workspace';
import { ticketsKeyHintOf, ticketsKeyLabelOf } from './tickets-key';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// What the project's form calls the project a Tickets connector reads, and what an empty one reads:
// as its plug-in names it (an Issues repository, an Issues project), else a project key — for a
// connector a human added, a key the bundle lacks, or none chosen.
const withTicketsKey = (ticketsKey: string | null): ConnectorView[] =>
  ROLE_CONNECTORS.map((connector) => ({
    id: connector.id,
    key: connector.key,
    name: connector.name,
    description: connector.description,
    kind: connector.kind,
    authMode: connector.authMode,
    authScheme: connector.authScheme,
    url: connector.url,
    harnessServerName: connector.harnessServerName,
    tracker: connector.tracker,
    roles: connector.roles,
    siteUrl: connector.siteUrl,
    builtIn: connector.builtIn,
    status: connector.status,
    statusMessage: connector.statusMessage,
    checkedAt: connector.checkedAt,
    serverName: connector.serverName,
    credential: connector.credential,
    usedBy: connector.usedBy,
    guidance: {
      credentialHelp: connector.guidance.credentialHelp,
      harnessHelp: connector.guidance.harnessHelp,
      apiUrlExample: connector.guidance.apiUrlExample,
      ticketsKey,
    },
    group: connector.group,
  }));

describe('ticketsKeyLabelOf: what the project’s form calls the project a Tickets connector reads', () => {
  test('Given a connector whose plug-in names an Issues repository, when it is chosen, then the field is called so', () => {
    const connectors = withTicketsKey('repository');
    expect(ticketsKeyLabelOf(connectors, connectors[0]?.id ?? '')).toBe(
      'configure.ticketsKey.repository',
    );
  });

  test('Given a connector a human added, a key the bundle lacks, or none chosen, then it is a project key', () => {
    expect(ticketsKeyLabelOf(withTicketsKey(null), ROLE_CONNECTORS[0]?.id ?? '')).toBe(
      'configure.ticketsKey.projectKey',
    );
    expect(ticketsKeyLabelOf(withTicketsKey('gitlab'), ROLE_CONNECTORS[0]?.id ?? '')).toBe(
      'configure.ticketsKey.projectKey',
    );
    expect(ticketsKeyLabelOf(withTicketsKey('repository'), '')).toBe(
      'configure.ticketsKey.projectKey',
    );
  });
});

describe('ticketsKeyHintOf: what the project’s form says an empty one reads', () => {
  test('Given a connector whose plug-in names an Issues repository, when it is chosen, then the hint says an empty one reads the repository’s own issues; a project key, that it reads nothing', () => {
    const connectors = withTicketsKey('repository');
    expect(ticketsKeyHintOf(connectors, connectors[0]?.id ?? '')).toBe(
      'configure.ticketsKeyHint.repository',
    );
    expect(ticketsKeyHintOf(withTicketsKey(null), ROLE_CONNECTORS[0]?.id ?? '')).toBe(
      'configure.ticketsKeyHint.projectKey',
    );
  });
});
