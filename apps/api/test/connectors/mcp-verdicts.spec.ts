import { describe, expect, test } from 'vitest';
import { NO_MINIMUM_TOOLS } from '../../src/connectors/connectors.constants';
import type { McpProbeResult } from '../../src/connectors/probes/probes.interface';
import { McpVerdictsUtils } from '../../src/connectors/probes/utils/mcp-verdicts.utils';

// Proves `McpVerdictsUtils.of`: a server that refused the credential records it refused, one not
// reached records nothing, one with fewer tools than the minimum records it refused naming what
// it misses, and one connected, or with no minimum, records it ok.
const verdicts = new McpVerdictsUtils();

// What a probe read: the server answered with two tools, or it failed, refusing the credential or not.
const answered = (): McpProbeResult => ({
  ok: true,
  rejected: false,
  toolNames: ['search', 'fetch'],
  message: 'Connected: 2 tools',
  status: null,
  cause: null,
});

const failed = (rejected: boolean, message: string, status: number | null): McpProbeResult => ({
  ok: false,
  rejected,
  toolNames: [],
  message,
  status,
  cause: message,
});

const FIVE_TOOLS = { count: 5, missing: 'the API token misses scopes' };

describe('McpVerdictsUtils.of: what the test of an MCP server says, and records on its credential', () => {
  test('Given a server that refused the credential, then the test fails and the credential is recorded refused', () => {
    const verdict = verdicts.of({
      result: failed(true, 'The server refused the credential (401)', 401),
      minimum: FIVE_TOOLS,
    });

    expect(verdict).toEqual({
      outcome: { status: 'error', message: 'The server refused the credential (401)' },
      validations: ['error'],
    });
  });

  test('Given a server that could not be reached, then the test fails and nothing is recorded on the credential', () => {
    const verdict = verdicts.of({
      result: failed(false, 'Not reachable: fetch failed', null),
      minimum: FIVE_TOOLS,
    });

    expect(verdict).toEqual({
      outcome: { status: 'error', message: 'Not reachable: fetch failed' },
      validations: [],
    });
  });

  test('Given a server with fewer tools than the catalogue expects, then the credential is recorded refused, naming what it misses', () => {
    const verdict = verdicts.of({ result: answered(), minimum: FIVE_TOOLS });

    expect(verdict).toEqual({
      outcome: {
        status: 'error',
        message: 'Connected, but with only 2 tools: the API token misses scopes',
      },
      validations: ['error'],
    });
  });

  test('Given a server connected with the tools expected, or with no minimum, then the credential is recorded ok', () => {
    expect(verdicts.of({ result: answered(), minimum: NO_MINIMUM_TOOLS })).toEqual({
      outcome: { status: 'ok', message: 'Connected: 2 tools' },
      validations: ['ok'],
    });
  });
});
