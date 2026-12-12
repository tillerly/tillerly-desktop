import { describe, expect, test } from 'vitest';
import { i18n } from '@/lib/i18n/i18n';
import { CLAUDE_GUIDANCE as CLAUDE, CODEX_GUIDANCE as CODEX } from '@/mocks/fixtures/harness';
import { wordsOf } from './guidance';
import { ACCOUNT_LOGIN, CLI_LOOKUP, HARNESS_AUTH_MODE } from './labels';

// The words of the Harness page from the names of the harness in use (D105), with the real bundle:
// Claude Code's read as they always did; another harness's leave no word of Claude.
const t = i18n.getFixedT('en', 'harness');

describe('The words of the Harness page, from the names of the harness in use (D105)', () => {
  test('Given Claude Code, when the page words its login, its key and its CLI, then it reads as it always did', () => {
    const words = wordsOf({ name: 'Claude Code', guidance: CLAUDE });
    expect(t(HARNESS_AUTH_MODE.account, words)).toBe('Claude account login');
    expect(t(HARNESS_AUTH_MODE.api_key, words)).toBe('Anthropic API key');
    expect(t(ACCOUNT_LOGIN[CLAUDE.login], words)).toBe(
      'The agents use the account you are logged in with in Claude Code. To log in again, run <code>claude</code> and use <code>/login</code>.',
    );
    expect(t('auth.apiKey', words)).toBe(
      'The key is passed to each session as ANTHROPIC_API_KEY. Create it at console.anthropic.com → API keys.',
    );
    expect(t('auth.defaultLabel', words)).toBe('Anthropic API key');
    expect(t(CLI_LOOKUP[CLAUDE.cliLookup], words)).toBe(
      'Empty: the Claude Code of the newest VS Code extension, or the claude in PATH.',
    );
    expect(t('usage.source', words)).toBe('From /usage of Claude Code');
  });

  test('Given another harness, when the page words it, then no word of Claude is left', () => {
    const words = wordsOf({ name: 'OpenAI Codex', guidance: CODEX });
    const sentences = [
      t(HARNESS_AUTH_MODE.account, words),
      t(HARNESS_AUTH_MODE.api_key, words),
      t(ACCOUNT_LOGIN[CODEX.login], words),
      t('auth.apiKey', words),
      t('auth.defaultLabel', words),
      t(CLI_LOOKUP[CODEX.cliLookup], words),
      t('usage.source', words),
    ];
    expect(sentences.join(' ')).not.toMatch(/claude|anthropic/i);
    expect(t(ACCOUNT_LOGIN[CODEX.login], words)).toContain('run <code>codex login</code>.');
  });
});
