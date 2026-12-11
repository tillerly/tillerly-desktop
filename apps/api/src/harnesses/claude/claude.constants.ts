import {
  CLAUDE_API_KEY_ENV,
  CLAUDE_COMMAND,
  CLAUDE_HARNESS_KEY,
} from '@tillerly/runner/protocol/harnesses/claude/claude.constants';
import type { HarnessDefaults, ModelDefaults } from '../harnesses.interface';
import type { HarnessGuidance } from '../harnesses.types';

export const CLAUDE_HARNESS: HarnessDefaults = {
  key: CLAUDE_HARNESS_KEY,
  name: 'Claude Code',
  description:
    'Anthropic Claude Code CLI: the one bundled with the VS Code extension, or the claude in PATH.',
  available: true,
};

export const CLAUDE_MODELS: readonly ModelDefaults[] = [
  { key: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
  { key: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
  { key: 'claude-fable-5-1', name: 'Claude Fable 5.1' },
  { key: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5' },
];

export const CLAUDE_DEFAULT_MODEL_KEY = 'claude-opus-5-5';

// "Claude account login", "Anthropic API key"; the account logs in again with /login inside the CLI;
// the Runner finds the CLI of the newest VS Code extension first, then the claude in PATH
// (ClaudeBinaryUtils); /usage tells the plan's limits.
export const CLAUDE_GUIDANCE: HarnessGuidance = {
  account: 'Claude',
  keyVendor: 'Anthropic',
  keyConsole: 'console.anthropic.com → API keys',
  apiKeyEnv: CLAUDE_API_KEY_ENV,
  command: CLAUDE_COMMAND,
  login: 'in_cli',
  loginCommand: '/login',
  cliLookup: 'extension_then_path',
  usageCommand: '/usage',
};
