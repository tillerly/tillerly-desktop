import { describe, expect, test } from 'vitest';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';

// `ClaudeServerNameUtils.toolPrefixOf` of the API, Claude Code's name of a server's tools: a
// claude.ai connector's (a second account, punctuation, its runs of `_` collapsed), and a server
// added to Claude Code itself (`claude mcp add`), which keeps them.
const names = new ClaudeServerNameUtils();

describe("ClaudeServerNameUtils.toolPrefixOf: the name Claude Code gives a server's tools (its hn, 2.1.280)", () => {
  test.each([
    ['claude.ai Datadog', 'claude_ai_Datadog'],
    ['claude.ai Datadog (2)', 'claude_ai_Datadog_2'],
    ['claude.ai Foo & Bar', 'claude_ai_Foo_Bar'],
    ['claude.ai Acme Knowledge Base', 'claude_ai_Acme_Knowledge_Base'],
    ['Atlassian', 'Atlassian'],
    ['plugin:acme:server', 'plugin_acme_server'],
    // Only a claude.ai connector's runs are collapsed: a server of the user keeps them.
    ['my  server (2)', 'my__server__2_'],
  ])('Given the server %s, when its tools are named, then their prefix is %s', (name, expected) => {
    expect(names.toolPrefixOf(name)).toBe(expected);
  });
});
