import type { HarnessGuidance, HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The names Claude Code's plug-in gives the Harness page (D105), typed by the contract: the words
// the tests read are the ones the page said before the names came from the API. Imported by the
// tests only.
export const CLAUDE_GUIDANCE: HarnessGuidance = {
  account: 'Claude',
  keyVendor: 'Anthropic',
  keyConsole: 'console.anthropic.com → API keys',
  apiKeyEnv: 'ANTHROPIC_API_KEY',
  command: 'claude',
  login: 'in_cli',
  loginCommand: '/login',
  cliLookup: 'path_then_installers',
  usageCommand: '/usage',
};

// OpenAI Codex's, announced: no word of Claude in them.
export const CODEX_GUIDANCE: HarnessGuidance = {
  account: 'ChatGPT',
  keyVendor: 'OpenAI',
  keyConsole: 'platform.openai.com → API keys',
  apiKeyEnv: 'OPENAI_API_KEY',
  command: 'codex',
  login: 'command',
  loginCommand: 'codex login',
  cliLookup: 'path',
  usageCommand: '/status',
};

// The harness a member's agents run on, as another page reads it (the connectors name its account):
// Claude Code, selected, with the names given.
export const harnessInUse = (guidance: HarnessGuidance = CLAUDE_GUIDANCE): HarnessView => ({
  id: 'harness-claude',
  key: 'claude',
  name: 'Claude Code',
  description: '',
  available: true,
  selected: true,
  configuration: {
    binaryPath: null,
    resolvedBinaryPath: null,
    authMode: 'account',
    defaultModelId: null,
    status: 'unknown',
    statusMessage: null,
    version: null,
    checkedAt: null,
    checkedOn: null,
    answer: 'none',
  },
  models: [],
  credential: null,
  guidance,
});
