import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ProcessUtils } from '../../src/common/utils/process.utils';
import { BROWSER_ENVIRONMENT } from '../../src/control-plane/control-plane.constants';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import type { BrowserFacts } from '../../src/control-plane/control-plane.interface';
import { PairingBrowserUtils } from '../../src/control-plane/utils/pairing-browser.utils';
import { processUtils } from '../common/runner-utils';

// When the Runner opens the browser on its pairing's link (D77, 8d): on a terminal a person reads,
// on macOS or Linux with a desktop, never with --no-browser, and only on a web page.

const LINK = 'https://tillerly.acme.example/settings/runner?code=ABCD2345';
const MAC: BrowserFacts = {
  browser: true,
  interactive: true,
  platform: 'darwin',
  display: false,
  link: LINK,
};

const browser = new PairingBrowserUtils(processUtils(), new EnvironmentUtils(), {
  url: 'https://tillerly.acme.example',
  urlGiven: true,
  name: 'machine',
  browser: true,
  mode: 'terminal',
});

describe('The browser opened on a pairing link', () => {
  test.each([
    ['macOS, on a terminal', MAC, 'open'],
    ['Linux with a desktop', { ...MAC, platform: 'linux', display: true }, 'xdg-open'],
  ] as const)(
    'Given %s, when the Runner prints its link, then it opens it with %s',
    (_, facts, command) => {
      expect(browser.commandFor(facts)).toBe(command);
    },
  );

  test.each([
    ['--no-browser', { ...MAC, browser: false }],
    ['no terminal (a service)', { ...MAC, interactive: false }],
    ['Linux without a desktop (SSH)', { ...MAC, platform: 'linux', display: false }],
    ['Windows', { ...MAC, platform: 'win32' }],
    ['a link that is no web page', { ...MAC, link: 'file:///etc/passwd' }],
  ] as const)('Given %s, when the Runner prints its link, then it opens nothing', (_, facts) => {
    expect(browser.commandFor(facts)).toBeNull();
  });
});

describe('The opener started', () => {
  const launched: { file: string; args: readonly string[]; env: NodeJS.ProcessEnv }[] = [];
  const recorder = {
    launch: (file: string, args: readonly string[], env: NodeJS.ProcessEnv) => {
      launched.push({ file, args, env });
    },
  } as ProcessUtils;
  const tty = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');

  beforeEach(() => {
    launched.length = 0;
    Object.defineProperty(process.stdout, 'isTTY', { value: true, configurable: true });
    vi.stubEnv('DISPLAY', ':0');
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-secret');
  });

  afterEach(() => {
    Object.defineProperty(process.stdout, 'isTTY', tty ?? { value: undefined, configurable: true });
    vi.unstubAllEnvs();
  });

  test('Given a terminal on a desktop, when the Runner opens its link, then the opener is given the link alone and only the variables a desktop needs, none of its secrets', () => {
    const opener = new PairingBrowserUtils(recorder, new EnvironmentUtils(), {
      url: 'https://tillerly.acme.example',
      urlGiven: true,
      name: 'machine',
      browser: true,
      mode: 'terminal',
    });

    opener.open(LINK);

    expect(launched).toHaveLength(1);
    expect(launched[0]?.args).toEqual([LINK]);
    expect(
      Object.keys(launched[0]?.env ?? {}).every((name) => BROWSER_ENVIRONMENT.includes(name)),
    ).toBe(true);
    expect(launched[0]?.env).toMatchObject({ DISPLAY: ':0' });
    expect(launched[0]?.env).not.toHaveProperty('ANTHROPIC_API_KEY');
  });
});
