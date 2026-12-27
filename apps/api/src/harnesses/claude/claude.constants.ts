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
  description: 'Anthropic Claude Code CLI: the claude in PATH, or where its installer put it.',
  available: true,
};

export const CLAUDE_MODELS: readonly ModelDefaults[] = [
  { key: 'claude-opus-5-6', name: 'Claude Opus 5.6' },
  { key: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6' },
  { key: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
  { key: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
  { key: 'claude-fable-5-1', name: 'Claude Fable 5.1' },
  { key: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5' },
];

export const CLAUDE_DEFAULT_MODEL_KEY = 'claude-opus-5-6';

// "Claude account login", "Anthropic API key"; the account logs in again with /login inside the CLI;
// the Runner finds the claude in PATH, then where its installers write it, never an editor's
// extension (ClaudeBinaryUtils, D176); /usage tells the plan's limits.
export const CLAUDE_GUIDANCE: HarnessGuidance = {
  account: 'Claude',
  keyVendor: 'Anthropic',
  keyConsole: 'console.anthropic.com → API keys',
  apiKeyEnv: CLAUDE_API_KEY_ENV,
  command: CLAUDE_COMMAND,
  login: 'in_cli',
  loginCommand: '/login',
  cliLookup: 'path_then_installers',
  usageCommand: '/usage',
};

// The API an API key of Claude Code's is tested against, by listing the models (no token spent): 200 for
// a key it accepts, 401 for one wrong or revoked. Waited for at most API_KEY_CHECK_TIMEOUT_MS, never
// asked twice: a save or a check is answered within it.
export const ANTHROPIC_API_URL = 'https://api.anthropic.com';
export const API_KEY_CHECK_TIMEOUT_MS = 10_000;

// What the check of an API key says, by Anthropic's answer.
export const API_KEY_VERDICTS = {
  accepted: 'Anthropic accepted the API key',
  refused: (status: number) =>
    `Anthropic refused the API key (${status}): check it, or make another on console.anthropic.com`,
  unreachable: (cause: string) => `Anthropic could not be reached: ${cause}`,
  failed: (status: number) => `Anthropic answered ${status}: try again later`,
  unsendable: 'The API key holds a character no request can carry: paste it again',
} as const;
