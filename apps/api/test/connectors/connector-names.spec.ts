import { describe, expect, test } from 'vitest';
import type { ConnectorNaming } from '../../src/connectors/connectors.types';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';

// A tool of a connector's server, read back from the name the harness of a session gave it (D155): the
// server named as the Runner names it in the session's permissions — the key of one stored with a
// credential, the harness's name of one it authorizes.

const names = new ConnectorNamesUtils(
  new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
);

const STORED: ConnectorNaming = {
  key: 'atlassian',
  name: 'Atlassian',
  kind: 'mcp',
  authMode: 'credential',
  harnessServerName: null,
};
const AUTHORIZED: ConnectorNaming = {
  key: 'datadog-ai',
  name: 'Datadog',
  kind: 'mcp',
  authMode: 'harness',
  harnessServerName: 'claude.ai Datadog',
};

describe('ConnectorNamesUtils.toolOf: a tool read back on its connector (D155)', () => {
  test('Given a connector stored with a credential, when a denied tool is read back, then its server is its key, never its name', () => {
    expect(names.toolOf('claude', STORED, 'mcp__atlassian__createJiraIssue')).toBe(
      'createJiraIssue',
    );
    expect(names.toolOf('claude', STORED, 'mcp__Atlassian__createJiraIssue')).toBeNull();
  });

  test('Given a connector Claude Code authorizes, when a denied tool is read back, then its server is the name Claude Code knows it by', () => {
    expect(names.toolOf('claude', AUTHORIZED, 'mcp__claude_ai_Datadog__search_datadog_logs')).toBe(
      'search_datadog_logs',
    );
    expect(names.toolOf('claude', AUTHORIZED, 'mcp__datadog-ai__search_datadog_logs')).toBeNull();
  });

  test('Given a harness the service does not know, when a tool is read back, then it is none, never a refusal', () => {
    expect(names.toolOf('codex', STORED, 'mcp__atlassian__createJiraIssue')).toBeNull();
  });
});
