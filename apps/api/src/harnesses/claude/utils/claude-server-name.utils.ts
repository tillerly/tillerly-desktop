import { Injectable } from '@nestjs/common';
import { CLAUDE_AI_SERVER_PREFIX } from '@tillerly/runner/protocol/harnesses/claude/claude.constants';

// The API's copy of Claude Code's server-name rule (`toolPrefixOf`): the name it gives a server's
// tools, which every comparison of two server names reads — the descriptor's and the connectors'.
// The Runner's own copy, for the adapter and its permissions, is held equal by
// `claude-harness-pair.spec.ts` (D96).
@Injectable()
export class ClaudeServerNameUtils {
  // The name Claude Code gives a server's tools (mcp__<prefix>__<tool>), as its own `hn` writes it
  // (read in the binary of 2.1.280): every character but a letter, a digit, `_` and `-` becomes `_`;
  // a claude.ai connector's runs of `_` then become one, and none is left at either end — "claude.ai
  // Datadog (2)" is claude_ai_Datadog_2, never claude_ai_Datadog__2_, which a rule would read as the
  // tool `2_` of claude_ai_Datadog. ConnectorNamesUtils.toolPrefixOf says the same.
  toolPrefixOf(name: string): string {
    const replaced = name.replace(/[^a-zA-Z0-9_-]/g, '_');
    return this.isClaudeAiConnector(name)
      ? replaced.replace(/_+/g, '_').replace(/^_|_$/g, '')
      : replaced;
  }

  // Whether `claude mcp list` names a connector of the claude.ai account ("claude.ai Datadog"): the
  // only servers outside its MCP configuration a session loads under `--setting-sources ''` (D182).
  isClaudeAiConnector(name: string): boolean {
    return name.startsWith(CLAUDE_AI_SERVER_PREFIX);
  }
}
