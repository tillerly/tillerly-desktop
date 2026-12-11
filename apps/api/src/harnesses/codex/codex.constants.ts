import type { HarnessDefaults } from '../harnesses.interface';
import type { HarnessGuidance } from '../harnesses.types';

// In the catalogue, not available: no descriptor and no adapter yet, so no member can select it.
export const CODEX_HARNESS: HarnessDefaults = {
  key: 'codex',
  name: 'OpenAI Codex',
  description: 'OpenAI Codex CLI, for ChatGPT accounts. Coming soon.',
  available: false,
};

// Its names, never shown while it is not available. The login, the account and the key are what
// OpenAI documents of the Codex CLI (codex login signs in with ChatGPT, or takes an OPENAI_API_KEY);
// the usage command and where the CLI is looked for are not checked: the adapter that makes it
// available checks them.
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
