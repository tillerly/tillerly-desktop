import { Injectable } from '@nestjs/common';
import { CLAUDE_AI_SERVER_PREFIX } from '../../../protocol/harnesses/claude/claude.constants';

// The Runner's copy of Claude Code's server-name rule (`toolPrefixOf`): the name it gives a
// server's tools, which the adapter and its permissions compare server names by. The API's own
// copy is held equal by `claude-harness-pair.spec.ts` (D96).
@Injectable()
export class ClaudeServerNameUtils {
  // The name Claude Code gives a server's tools (mcp__<prefix>__<tool>), as its own `hn` writes it
  // (read in the binary of 2.1.280): every character but a letter, a digit, `_` and `-` becomes `_`;
  // a claude.ai connector's runs of `_` then become one, and none is left at either end — "claude.ai
  // Datadog (2)" is claude_ai_Datadog_2, never claude_ai_Datadog__2_, which a rule would read as the
  // tool `2_` of claude_ai_Datadog. ConnectorNamesUtils.toolPrefixOf says the same.
  toolPrefixOf(name: string): string {
    const replaced = name.replace(/[^a-zA-Z0-9_-]/g, '_');
    return name.startsWith(CLAUDE_AI_SERVER_PREFIX)
      ? replaced.replace(/_+/g, '_').replace(/^_|_$/g, '')
      : replaced;
  }
}
