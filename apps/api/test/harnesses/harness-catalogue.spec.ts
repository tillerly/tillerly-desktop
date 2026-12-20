import { describe, expect, test } from 'vitest';
import { HarnessCatalogueUtils } from '../../src/harnesses/utils/harness-catalogue.utils';

// `HarnessCatalogueUtils`, the catalogue read from the harnesses' plug-ins (D105): Claude Code then
// OpenAI Codex, each key once; each harness's default model, none with no models or no plug-in;
// Claude Code's names as the page always said them, another harness's its own, and a key no
// plug-in has any more said in the default harness's names.
const catalogue = new HarnessCatalogueUtils();

describe('HarnessCatalogueUtils: the catalogue read from the harnesses plug-ins (D105)', () => {
  test('Given the plug-ins, when the catalogue is listed, then Claude Code comes first and OpenAI Codex after it, each key once', () => {
    expect(catalogue.all().map((plugin) => plugin.harness.key)).toEqual(['claude', 'codex']);
  });

  test("Given a harness, when its default model is asked, then it is its plug-in's, and none for one with no models or no plug-in", () => {
    expect(catalogue.defaultModelKeyOf('claude')).toBe('claude-opus-5-5');
    expect(catalogue.defaultModelKeyOf('codex')).toBeNull();
    expect(catalogue.defaultModelKeyOf('gone')).toBeNull();
  });

  test('Given Claude Code, when its names are asked, then the page says it as it always did: the Claude account, an Anthropic key in ANTHROPIC_API_KEY, /login inside claude', () => {
    expect(catalogue.guidanceOf('claude')).toEqual({
      account: 'Claude',
      keyVendor: 'Anthropic',
      keyConsole: 'console.anthropic.com → API keys',
      apiKeyEnv: 'ANTHROPIC_API_KEY',
      command: 'claude',
      login: 'in_cli',
      loginCommand: '/login',
      cliLookup: 'path_then_installers',
      usageCommand: '/usage',
    });
  });

  test("Given another harness, when its names are asked, then they are its own; and a harness no plug-in has any more is said in the default harness's names", () => {
    expect(catalogue.guidanceOf('codex')).toMatchObject({
      account: 'ChatGPT',
      keyVendor: 'OpenAI',
      apiKeyEnv: 'OPENAI_API_KEY',
      login: 'command',
      loginCommand: 'codex login',
    });
    expect(catalogue.guidanceOf('gone')).toEqual(catalogue.guidanceOf('claude'));
  });
});
