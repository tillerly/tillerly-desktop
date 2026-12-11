import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { AgentMcpServer, ConnectorForUse } from '../../src/connectors/connectors.interface';
import type { ConnectorAuthMode, ConnectorKind } from '../../src/connectors/connectors.types';
import type { McpProbeResult } from '../../src/connectors/probes/probes.interface';
import type { ConnectorToolsMiss } from '../../src/connectors/probes/probes.types';
import { ToolListingUtils } from '../../src/connectors/probes/utils/tool-listing.utils';
import type { StoredCredential } from '../../src/credentials/credentials.interface';
import { OWNER } from '../tenancy/owner-fixtures';

// Why a connector's server is not asked for its tools, what its answer says, and what the page is
// answered (D155).

const listing = new ToolListingUtils(new OptionalUtils());

const CREDENTIAL: StoredCredential = {
  id: 'credential-1',
  label: 'token',
  username: null,
  hint: '••••AB12',
  expiresAt: null,
  status: 'ok',
  statusMessage: null,
  validatedAt: null,
  updatedAt: new Date('2026-11-19T10:00:00.000Z'),
  encryptedSecret: 'sealed',
};

const SERVER: AgentMcpServer = { url: 'https://mcp.acme.example/tools', headers: {} };

interface ConnectorFixture {
  kind?: ConnectorKind;
  authMode?: ConnectorAuthMode;
  credential?: StoredCredential | null;
}

const connectorOf = (fixture: ConnectorFixture): ConnectorForUse => ({
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
  id: 'connector-1',
  key: 'acme-tools',
  name: 'Acme tools',
  kind: fixture.kind ?? 'mcp',
  authMode: fixture.authMode ?? 'credential',
  authScheme: 'bearer',
  url: SERVER.url,
  harnessServerName: null,
  tracker: null,
  builtIn: false,
  credential: fixture.credential === undefined ? CREDENTIAL : fixture.credential,
});

const probeOf = (ok: boolean, rejected: boolean, toolNames: string[] = []): McpProbeResult => ({
  ok,
  rejected,
  toolNames,
  message: ok ? 'Connected' : 'Not reachable: no answer within 15 seconds',
  status: null,
  cause: null,
});

describe('ToolListingUtils.missBeforeProbe: why a server is not asked (D155)', () => {
  test.each<
    [string, ConnectorFixture, AgentMcpServer | null, string | null, ConnectorToolsMiss | null]
  >([
    ['a connector Claude Code authorizes', { authMode: 'harness' }, SERVER, null, 'harness_login'],
    ['an API reached through no MCP server', { kind: 'api' }, null, null, 'not_mcp'],
    ['an MCP server with no URL', {}, null, null, 'no_url'],
    ['a credential expired', {}, SERVER, 'The credential expired', 'no_credential'],
    ['no credential', { credential: null }, SERVER, null, 'no_credential'],
    ['an MCP server with its credential', {}, SERVER, null, null],
    ["an API's vendor's MCP server (GH44)", { kind: 'api' }, SERVER, null, null],
  ])('Given %s, when it is read, then the miss is %s', (_case, fixture, server, problem, miss) => {
    expect(listing.missBeforeProbe({ connector: connectorOf(fixture), server, problem })).toBe(
      miss,
    );
  });
});

describe('ToolListingUtils.missOfProbe: what a server asked says (D155)', () => {
  test.each<[string, McpProbeResult, ConnectorToolsMiss | null]>([
    ['refused the credential', probeOf(false, true), 'credential_refused'],
    ['did not answer', probeOf(false, false), 'unreachable'],
    ['listed its tools', probeOf(true, false, ['search']), null],
  ])(
    'Given a server that %s, when its answer is read, then the miss is %s',
    (_case, probe, miss) => {
      expect(listing.missOfProbe(probe)).toBe(miss);
    },
  );
});

describe('ToolListingUtils.answerOf: the tools the page is answered (D155)', () => {
  test('Given a server that listed its tools, when the answer is built, then they are its, from the server, even when the integrations know others', () => {
    expect(
      listing.answerOf({
        miss: null,
        probe: probeOf(true, false, ['search', 'fetch']),
        integrationTools: ['getJiraIssue'],
      }),
    ).toStrictEqual({ tools: ['search', 'fetch'], source: 'server', miss: null, message: null });
  });

  test("Given a server that did not answer, when the integrations know its tools, then they are the integrations', with the server's words", () => {
    expect(
      listing.answerOf({
        miss: 'unreachable',
        probe: probeOf(false, false),
        integrationTools: ['getJiraIssue'],
      }),
    ).toStrictEqual({
      tools: ['getJiraIssue'],
      source: 'integration',
      miss: 'unreachable',
      message: 'Not reachable: no answer within 15 seconds',
    });
  });

  test('Given a server not asked, or one that refused the credential, when nothing knows its tools, then there are none and no source; only a server that did not answer has words', () => {
    expect(
      listing.answerOf({ miss: 'harness_login', probe: null, integrationTools: [] }),
    ).toStrictEqual({ tools: [], source: null, miss: 'harness_login', message: null });
    expect(
      listing.answerOf({
        miss: 'credential_refused',
        probe: probeOf(false, true),
        integrationTools: [],
      }),
    ).toStrictEqual({ tools: [], source: null, miss: 'credential_refused', message: null });
  });
});
