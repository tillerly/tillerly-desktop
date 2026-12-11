import { CLAUDE_PLUGIN } from './claude/claude.plugin';
import { CODEX_PLUGIN } from './codex/codex.plugin';
import type { HarnessPlugin } from './harness-plugin.interface';

// The harnesses of the catalogue, an explicit list, never discovered (D100, D105): a new harness is
// its folder and one line here, beside its descriptor (HarnessDescriptorsModule) and its adapter
// (apps/runner). The order is the one the start ensures them in.
export const HARNESS_PLUGINS: readonly HarnessPlugin[] = [CLAUDE_PLUGIN, CODEX_PLUGIN];
