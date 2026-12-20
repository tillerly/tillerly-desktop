import { afterEach, describe, expect, test } from 'vitest';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import type { EnvironmentInput } from '../../src/sessions/sessions.interface';
import { NodePathUtils } from '../../src/sessions/utils/node-path.utils';
import { RunEnvironmentUtils } from '../../src/sessions/utils/run-environment.utils';

// `RunEnvironmentUtils.environmentFor`, an allowlist (D113, D176): the service's secrets and tokens
// exported in the Runner's shell, and what its harness removes, never reach a session — a service's
// secret the machine's settings name neither —, while the variables a toolchain needs, its
// harness's prefixes and the names the machine adds pass, with the run's own `TMPDIR`, its
// harness's variables and its command secrets; its git given no credential helper and no prompt for a
// login, over a machine's variable of the same name (D213).

const environment = new RunEnvironmentUtils(new NodePathUtils(), new EnvironmentUtils());
const adapter: EnvironmentInput['adapter'] = {
  envToRemove: ['HARNESS_SESSION'],
  apiKeyEnv: 'HARNESS_API_KEY',
  passedEnvPrefixes: ['HARNESS_'],
};

const SET = [
  'TILLERLY_TOKEN_KEY',
  'TILLERLY_DATABASE_PASSWORD',
  'DATABASE_URL',
  'HARNESS_SESSION',
  'HARNESS_ENDPOINT',
  'GITHUB_TOKEN',
  'AWS_SECRET_ACCESS_KEY',
  'MACHINE_ADDED',
  'LC_ALL',
  'XDG_CONFIG_HOME',
  'HTTPS_PROXY',
  'TMPDIR',
  'GIT_CONFIG_COUNT',
];
const saved = new Map(SET.map((name) => [name, process.env[name]]));

afterEach(() => {
  saved.forEach((value, name) => {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  });
});

const sessionEnvironment = (): NodeJS.ProcessEnv =>
  environment.environmentFor({
    adapter,
    apiKey: null,
    repoPath: null,
    tmpDir: '/tmp/tillerly-run-1',
    // the machine's settings name a service's secret too: it is never passed (D113)
    machineVariables: ['MACHINE_ADDED', 'TILLERLY_TOKEN_KEY', 'GIT_CONFIG_COUNT'],
    harnessEnv: { HARNESS_IDLE_TIMEOUT: '3600000' },
    secretValues: { VAULT_TOKEN: 'from-its-command' },
  });

describe('RunEnvironmentUtils.environmentFor: an allowlist (D113, D176)', () => {
  test("Given the service's secrets and tokens exported in the Runner's shell, when a session's environment is made, then it has none of them, nor what its harness removes", () => {
    // given
    SET.forEach((name) => {
      process.env[name] = `value-of-${name}`;
    });

    // when
    const env = sessionEnvironment();

    // then
    ['TILLERLY_TOKEN_KEY', 'TILLERLY_DATABASE_PASSWORD', 'DATABASE_URL', 'HARNESS_SESSION']
      .concat('GITHUB_TOKEN', 'AWS_SECRET_ACCESS_KEY')
      .forEach((name) => {
        expect(env[name], name).toBeUndefined();
      });
  });

  test("Given the variables a toolchain needs, its harness's prefixes and the names the machine adds, when a session's environment is made, then they pass, with the run's own TMPDIR, its harness's variables and its command secrets", () => {
    // given
    SET.forEach((name) => {
      process.env[name] = `value-of-${name}`;
    });

    // when
    const env = sessionEnvironment();

    // then
    expect({
      lc: env.LC_ALL,
      xdg: env.XDG_CONFIG_HOME,
      proxy: env.HTTPS_PROXY,
      harness: env.HARNESS_ENDPOINT,
      machine: env.MACHINE_ADDED,
      tmp: env.TMPDIR,
      idle: env.HARNESS_IDLE_TIMEOUT,
      secret: env.VAULT_TOKEN,
      path: env.PATH,
    }).toStrictEqual({
      lc: 'value-of-LC_ALL',
      xdg: 'value-of-XDG_CONFIG_HOME',
      proxy: 'value-of-HTTPS_PROXY',
      harness: 'value-of-HARNESS_ENDPOINT',
      machine: 'value-of-MACHINE_ADDED',
      tmp: '/tmp/tillerly-run-1',
      idle: '3600000',
      secret: 'from-its-command',
      path: process.env.PATH,
    });
  });

  test("Given a credential helper of git on the machine, and a machine's variable of git's, when a session's environment is made, then its git asks no helper and prompts for no login (D213)", () => {
    // given
    process.env.GIT_CONFIG_COUNT = '3';

    // when
    const env = sessionEnvironment();

    // then
    expect({
      count: env.GIT_CONFIG_COUNT,
      key: env.GIT_CONFIG_KEY_0,
      value: env.GIT_CONFIG_VALUE_0,
      prompt: env.GIT_TERMINAL_PROMPT,
    }).toStrictEqual({ count: '1', key: 'credential.helper', value: '', prompt: '0' });
  });
});
