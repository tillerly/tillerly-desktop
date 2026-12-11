import { describe, expect, test } from 'vitest';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import type { HarnessServer } from '@tillerly/runner/protocol/harnesses/harnesses.types';

// Claude Code as the API knows it, with no CLI: what a Runner's report of its servers says.
const descriptor = new ClaudeHarnessDescriptor(new ClaudeServerNameUtils());

describe("ClaudeHarnessDescriptor.serverStatusOf: a connector authorized in Claude Code, from the Runner's report", () => {
  const servers: HarnessServer[] = [
    { name: 'claude.ai Datadog', status: 'connected' },
    { name: 'claude.ai Datadog (2)', status: 'needs_login' },
    { name: 'claude.ai Gmail', status: 'needs_login' },
    { name: 'claude.ai Slack', status: 'failed' },
    { name: 'Atlassian', status: 'connected' },
  ];
  const statusOf = (name: string, binaryPath: string | null = '/opt/claude') =>
    descriptor.serverStatusOf({ servers, name, binaryPath });

  test('Given a second account of a connector, when it is read by its tool prefix, then it is found by the prefix of the name Claude Code lists it under, never confused with the first', () => {
    expect(statusOf('claude_ai_Datadog_2').ok).toBe(false);
    expect(statusOf('claude.ai Datadog (2)').message).toBe(
      'claude.ai Datadog (2) needs a login: run /opt/claude, use /mcp and log in to claude.ai Datadog (2)',
    );
    expect(statusOf('claude_ai_Datadog').ok).toBe(true);
  });

  test('Given a report, when a connector known by its tool prefix or its own name is read, then it is found by the name Claude Code lists it under, and says what to do', () => {
    expect(statusOf('claude_ai_Datadog')).toStrictEqual({
      ok: true,
      message: 'Connected through Claude Code (claude_ai_Datadog)',
    });
    expect(statusOf('claude_ai_Gmail')).toStrictEqual({
      ok: false,
      message:
        'claude_ai_Gmail needs a login: run /opt/claude, use /mcp and log in to claude_ai_Gmail',
    });
    expect(statusOf('claude.ai Slack', null)).toStrictEqual({
      ok: false,
      message: 'claude.ai Slack is not connected in Claude Code: run claude mcp list to see why',
    });
    expect(statusOf('claude_ai_Notion')).toStrictEqual({
      ok: false,
      message:
        'Claude Code has no claude.ai connector named claude_ai_Notion: connect it on claude.ai, or store a credential here',
    });
  });

  test('Given a server of claude mcp add that the list says is connected, when a connector authorized in Claude Code names it, then it is not available: a session starts with no source of settings and loads only the claude.ai connectors (D182)', () => {
    expect(statusOf('Atlassian')).toStrictEqual({
      ok: false,
      message:
        "Atlassian is not a claude.ai connector: Claude Code's sessions load only the claude.ai connectors of its account, never a server added with claude mcp add. Store a credential here, or use a claude.ai connector",
    });
  });
});

describe('ClaudeHarnessDescriptor.toolOf: a tool read back from the name Claude Code gives it (D155)', () => {
  test.each([
    ['a server under its key', 'atlassian', 'mcp__atlassian__createJiraIssue', 'createJiraIssue'],
    [
      'a claude.ai connector',
      'claude.ai Datadog (2)',
      'mcp__claude_ai_Datadog_2__search_datadog_logs',
      'search_datadog_logs',
    ],
    ["another server's tool", 'atlassian', 'mcp__datadog__search_datadog_logs', null],
    ['the whole server', 'atlassian', 'mcp__atlassian', null],
    ['a command of the shell', 'atlassian', 'Bash', null],
  ])(
    'Given %s (%s, %s), when its tool is read back, then it is %s',
    (_case, server, name, tool) => {
      expect(descriptor.toolOf(server, name)).toBe(tool);
    },
  );
});
