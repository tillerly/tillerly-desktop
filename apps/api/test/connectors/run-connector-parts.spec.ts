import { describe, expect, test } from 'vitest';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import type { ConnectorKind } from '../../src/connectors/connectors.types';
import type { StoredCredential } from '../../src/credentials/credentials.interface';
import { RunConnectorPartsUtils } from '../../src/connectors/utils/run-connector-parts.utils';
import { OWNER } from '../tenancy/owner-fixtures';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// Proves what a connector with a stored credential brings to a run: a credential that cannot be
// used blocks it without reading the secret, an API adds nothing unless its vendor's MCP server
// is given to the agent, an MCP server with no URL blocks it, and one with a usable credential
// joins the session under its key, its headers built then.
const parts = new RunConnectorPartsUtils(new OptionalUtils());

// A connector of the run's owner with a stored credential, of its kind.
const connectorOf = (
  kind: ConnectorKind,
  key: string,
  name: string,
  url: string | null = null,
): ConnectorForUse => ({
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
  id: `connector-${key}`,
  key,
  name,
  kind,
  authMode: 'credential',
  authScheme: 'bearer',
  url,
  harnessServerName: null,
  tracker: null,
  builtIn: false,
  credential: { id: 'cred-1', username: null } as StoredCredential,
});

const grafana = connectorOf('mcp', 'grafana', 'Grafana');
const GRAFANA_SERVER = { url: 'https://grafana.example.com/mcp', headers: {} };
// An API whose vendor's MCP server the agents reach with the same credential.
const github = connectorOf('api', 'github', 'GitHub');
const GITHUB_SERVER = {
  url: 'https://mcp.example.com/mcp/',
  headers: { 'X-MCP-Toolsets': 'issues,context' },
};

// The headers are built only for a server that joins the run: any other row never asks them.
const HEADERS = () => ({ Authorization: 'Bearer secret' });
const UNASKED = (): Record<string, string> => {
  throw new Error('the secret was decrypted');
};

describe('RunConnectorPartsUtils.credentialPartOf: what a connector with a stored credential brings to a run', () => {
  test('Given a credential that cannot be used, then the run is blocked with why, and the secret is not read', () => {
    const part = parts.credentialPartOf({
      connector: grafana,
      server: GRAFANA_SERVER,
      problem: 'The Grafana credential expired on 5 Oct 2026: renew it on the Connectors page',
      headers: UNASKED,
    });

    expect(part).toEqual({
      blocker: 'The Grafana credential expired on 5 Oct 2026: renew it on the Connectors page',
    });
  });

  test('Given an API this service calls, and no MCP server of its vendor for the agent, then it adds nothing to the run: its key only gates it', () => {
    expect(
      parts.credentialPartOf({ connector: github, server: null, problem: null, headers: UNASKED }),
    ).toEqual({});
  });

  test('Given an MCP server with no URL, then the run is blocked until it is set', () => {
    expect(
      parts.credentialPartOf({ connector: grafana, server: null, problem: null, headers: UNASKED }),
    ).toEqual({ blocker: 'Grafana has no MCP server URL: set it on the Connectors page' });
  });

  test('Given an MCP server with a usable credential, then it joins the session under its key, the credential as headers', () => {
    expect(
      parts.credentialPartOf({
        connector: grafana,
        server: GRAFANA_SERVER,
        problem: null,
        headers: HEADERS,
      }),
    ).toEqual({
      harnessName: null,
      mcpServer: {
        type: 'http',
        url: 'https://grafana.example.com/mcp',
        headers: { Authorization: 'Bearer secret' },
      },
    });
  });

  test('Given an API whose vendor’s MCP server the agent is given tools on, then that server joins the session with the API’s credential and the server’s own headers', () => {
    expect(
      parts.credentialPartOf({
        connector: github,
        server: GITHUB_SERVER,
        problem: null,
        headers: HEADERS,
      }),
    ).toEqual({
      harnessName: null,
      mcpServer: {
        type: 'http',
        url: 'https://mcp.example.com/mcp/',
        headers: { 'X-MCP-Toolsets': 'issues,context', Authorization: 'Bearer secret' },
      },
    });
  });
});

describe('RunConnectorPartsUtils.serverOf: the MCP server a stored credential reaches in the session', () => {
  test('Given an MCP connector, then it is its own URL, none without one; given an API, then it is its vendor’s server when the session is given one, none otherwise', () => {
    expect(parts.serverOf(grafana, null)).toBeNull();
    expect(
      parts.serverOf(connectorOf('mcp', 'grafana', 'Grafana', GRAFANA_SERVER.url), null),
    ).toEqual(GRAFANA_SERVER);
    expect(parts.serverOf(github, GITHUB_SERVER)).toEqual(GITHUB_SERVER);
    expect(parts.serverOf(github, null)).toBeNull();
  });
});
