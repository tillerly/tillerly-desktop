import { describe, expect, test } from 'vitest';
import { ClaudeEventParserUtils } from '../../src/harnesses/claude/utils/claude-event-parser.utils';
import { TextUtils } from '../../src/common/utils/text.utils';

// `ClaudeEventParserUtils`, Claude Code's `stream-json` read as log, init and result events: the
// init's servers and start line; a subagent's tool call, nested, with its main argument; a read of
// a GitHub workflow run's logs naming the run; a failed tool result; the 401 login hint; the result
// with cost, turns and unique denials; a line that is not JSON kept as a system line.
const createClaudeEventParser = (): ClaudeEventParserUtils =>
  new ClaudeEventParserUtils(new TextUtils());

const line = (event: unknown): string => JSON.stringify(event);

describe('ClaudeEventParserUtils', () => {
  test('Given the init event, when parsed, then it returns the MCP servers and a start line', () => {
    // given
    const parser = createClaudeEventParser();

    // when
    const events = parser.parseLine(
      line({
        type: 'system',
        subtype: 'init',
        model: 'claude-opus-5-5',
        mcp_servers: [
          { name: 'Atlassian', status: 'connected' },
          { name: 'workflow', status: 'failed' },
        ],
      }),
    );

    // then
    expect(events).toEqual([
      {
        type: 'init',
        model: 'claude-opus-5-5',
        sessionId: undefined,
        mcpServers: [
          { name: 'Atlassian', status: 'connected' },
          { name: 'workflow', status: 'failed' },
        ],
      },
      {
        type: 'log',
        kind: 'system',
        message: 'Started claude-opus-5-5 · MCP: Atlassian connected, workflow failed',
        nested: false,
      },
    ]);
  });

  test('Given a tool call of a subagent, when parsed, then it shows the tool and its main argument, nested', () => {
    // given
    const parser = createClaudeEventParser();

    // when
    const [event] = parser.parseLine(
      line({
        type: 'assistant',
        parent_tool_use_id: 'toolu_1',
        message: {
          content: [
            {
              type: 'tool_use',
              name: 'mcp__claude_ai_Datadog__search_datadog_logs',
              input: { query: 'status:error' },
            },
          ],
        },
      }),
    );

    // then
    expect(event).toMatchObject({
      type: 'log',
      kind: 'tool',
      message: '→ Datadog search_datadog_logs: status:error',
      nested: true,
    });
  });

  test('Given a read of a GitHub workflow run’s logs, when parsed, then its line names the run', () => {
    // given
    const parser = createClaudeEventParser();

    // when
    const [event] = parser.parseLine(
      line({
        type: 'assistant',
        message: {
          content: [
            {
              type: 'tool_use',
              name: 'mcp__github__get_job_logs',
              input: { owner: 'acme', repo: 'shop', run_id: 9002, failed_only: true },
            },
          ],
        },
      }),
    );

    // then
    expect(event).toMatchObject({ kind: 'tool', message: '→ github get_job_logs: 9002' });
  });

  test('Given a failed tool result, when parsed, then it returns a tool error line', () => {
    // given
    const parser = createClaudeEventParser();

    // when
    const events = parser.parseLine(
      line({
        type: 'user',
        message: {
          content: [
            {
              type: 'tool_result',
              is_error: true,
              content: [{ type: 'text', text: 'Permission denied' }],
            },
          ],
        },
      }),
    );

    // then
    expect(events).toEqual([
      {
        type: 'log',
        kind: 'tool_error',
        message: '✗ Permission denied',
        nested: false,
        detail: 'Permission denied',
      },
    ]);
  });

  test('Given a 401 retry on the first attempt, when parsed, then it adds the login hint', () => {
    // given
    const parser = createClaudeEventParser();

    // when
    const events = parser.parseLine(
      line({
        type: 'system',
        subtype: 'api_retry',
        error_status: 401,
        error: 'authentication_failed',
        attempt: 1,
        max_retries: 10,
      }),
    );

    // then
    expect(events.map((event) => (event.type === 'log' ? event.message : ''))).toEqual([
      'API error 401 authentication_failed, retry 1/10',
      'Authentication failed: log in again with /login, or update Claude Code',
    ]);
  });

  test('Given the result event, when parsed, then it returns cost, turns and unique denials', () => {
    // given
    const parser = createClaudeEventParser();

    // when
    const [event] = parser.parseLine(
      line({
        type: 'result',
        subtype: 'success',
        is_error: false,
        duration_ms: 200000,
        num_turns: 42,
        total_cost_usd: 1.23,
        result: 'Done',
        permission_denials: [{ tool_name: 'WebFetch' }, { tool_name: 'WebFetch' }],
      }),
    );

    // then
    expect(event).toEqual({
      type: 'result',
      isError: false,
      subtype: 'success',
      durationMs: 200000,
      numTurns: 42,
      costUsd: 1.23,
      summary: 'Done',
      permissionDenials: ['WebFetch'],
    });
  });

  test('Given a line that is not JSON, when parsed, then it is kept as a system line', () => {
    expect(createClaudeEventParser().parseLine('Error: something broke')).toEqual([
      { type: 'log', kind: 'system', message: 'Error: something broke', nested: false },
    ]);
  });
});
