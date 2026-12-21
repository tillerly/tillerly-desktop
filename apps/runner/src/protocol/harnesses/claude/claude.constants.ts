import type { HarnessGuarantees } from '../harnesses.interface';

export const CLAUDE_HARNESS_KEY = 'claude';
// The rules of a repository Claude Code reads, as a prompt says them.
export const CLAUDE_RULES_FILES = '`CLAUDE.md` and `.claude/`';

// The command a message names when the Runner found no CLI to name: the one in PATH.
export const CLAUDE_COMMAND = 'claude';

// The environment variable Claude Code reads an API key from, when its member logs in with one: the
// Runner sets it for each session, the Harness page names it (the API's Claude Code plug-in).
export const CLAUDE_API_KEY_ENV = 'ANTHROPIC_API_KEY';

// How `claude mcp list` names a connector of the claude.ai account: "claude.ai Datadog".
export const CLAUDE_AI_SERVER_PREFIX = 'claude.ai ';

// What a harness guarantee, Claude Code guarantees all of: its rules for the files and git, its
// sandbox for the shell — whose network it sends through the Runner's proxy of the session
// (`httpProxyPort`, D133), which a confined shell asks of every harness.
export const CLAUDE_GUARANTEES: HarnessGuarantees = {
  files: ['read', 'edit_worktrees'],
  shell: ['none', 'confined'],
  git: ['none', 'history', 'own_branches'],
};

// What a command secret never sets (D153): Claude Code reads its settings, its sandbox and its model's
// endpoint from variables of these prefixes (`CLAUDE_CONFIG_DIR`, `ANTHROPIC_BASE_URL`). The API
// refuses such a secret when it is added, and the Runner refuses a job that carries one (D225).
export const CLAUDE_RESERVED_ENV_PREFIXES: readonly string[] = ['CLAUDE', 'ANTHROPIC_'];
