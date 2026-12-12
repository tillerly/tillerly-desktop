import { describe, expect, test } from 'vitest';
import { AgentMcpCheckFailed } from '../../src/connectors/probes/probes.errors';
import type { McpProbeResult } from '../../src/connectors/probes/probes.interface';
import { AgentMcpCheckUtils } from '../../src/connectors/probes/utils/agent-mcp-check.utils';

// Proves what the check of an API's agents' MCP server says in a connection test (D166): its
// tools counted when it answers, a refusal with its status in the server's words, and a failure
// with no status when it does not answer.
const checks = new AgentMcpCheckUtils();

// What a probe of the agents' MCP server read: its tools, or its failure with its status and words.
const answered = (toolNames: string[]): McpProbeResult => ({
  ok: true,
  rejected: false,
  toolNames,
  message: `Connected: ${toolNames.length} tools`,
  status: null,
  cause: null,
});

const failed = (rejected: boolean, status: number | null, cause: string): McpProbeResult => ({
  ok: false,
  rejected,
  toolNames: [],
  message: 'not read by the check',
  status,
  cause,
});

// The failure the check threw, for its message and its status.
const failureOf = (result: McpProbeResult): AgentMcpCheckFailed => {
  try {
    checks.messageOf('GitLab', result);
  } catch (error) {
    if (error instanceof AgentMcpCheckFailed) {
      return error;
    }
    throw error;
  }
  throw new Error('the check did not fail');
};

describe('AgentMcpCheckUtils.messageOf: the agents’ MCP server in a connection test (D166)', () => {
  test('Given the server answering with its tools, then the check says the agents can use it, its tools counted', () => {
    expect(checks.messageOf('GitLab', answered(['get_user', 'save_work_item']))).toBe(
      "The agents can use GitLab's MCP server: 2 tools",
    );
  });

  test('Given the server refusing the token with a 403, then the check fails with that status, in the server’s words', () => {
    const failure = failureOf(failed(true, 403, 'insufficient_scope'));

    expect(failure.message).toBe(
      "GitLab's MCP server, which the agents use, refused the token (403): insufficient_scope",
    );
    expect(failure.status).toBe(403);
  });

  test('Given the server not answering, then the check fails with no status, saying why', () => {
    const failure = failureOf(failed(false, null, 'fetch failed'));

    expect(failure.message).toBe(
      "GitLab's MCP server, which the agents use, did not answer: fetch failed",
    );
    expect(failure.status).toBeUndefined();
  });
});
