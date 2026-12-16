import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { HarnessAdapters } from '../../src/harnesses/harness-adapters';
import { ConfigCommandsService } from '../../src/machine-settings/config-commands.service';
import {
  ConfigCommandRefused,
  MachineSettingsUnreadable,
} from '../../src/machine-settings/machine-settings.errors';
import { MachineSettingsService } from '../../src/machine-settings/machine-settings.service';
import { configArgumentsSchema } from '../../src/machine-settings/machine-settings.validators';
import { MachineSettingsUtils } from '../../src/machine-settings/utils/machine-settings.utils';

// `tillerly-runner config` over a real settings file (D176): none written names nothing; a
// harness's path, caches, folders never read and variables set once each, the user's only, and
// shown; values removed or unset, the rest kept; a file written before link-allow read with none
// allowed; a relative path made absolute; a file not of its shape refused, never read as none.

let dataDir: string;
let path: string;
let settings: MachineSettingsService;
let commands: ConfigCommandsService;

// A Runner whose one harness is `acme`.
const harnesses = { has: (key: string) => key === 'acme' } as unknown as HarnessAdapters;

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'machine-settings-'));
  path = join(dataDir, 'runner', 'settings.json');
  settings = new MachineSettingsService(
    { machineSettingsPath: path } as RunnerConfig,
    new JsonFileService(),
    new MachineSettingsUtils(),
  );
  commands = new ConfigCommandsService(settings, new MachineSettingsUtils(), harnesses);
});

afterEach(() => rm(dataDir, { recursive: true, force: true }));

const config = (words: string[]) =>
  commands.run(configArgumentsSchema.parse({ positionals: ['config'].concat(words) }));

describe('tillerly-runner config: the machine’s settings, written by the Runner only (D176)', () => {
  test('Given none written, when they are read, then nothing is named and nothing added', () => {
    expect(settings.read()).toStrictEqual({
      harnessPaths: {},
      caches: [],
      noRead: [],
      variables: [],
      linkAllow: [],
    });
  });

  test('Given --json, when the settings are shown or changed, then they are answered whole on one line, for the application that runs the command (D206)', async () => {
    const changed = await commands.run(
      configArgumentsSchema.parse({
        positionals: ['config', 'cache', 'add', '/home/dev/.sbt'],
        json: true,
      }),
    );
    const shown = await commands.run(
      configArgumentsSchema.parse({ positionals: ['config', 'show'], json: true }),
    );

    expect(changed).toHaveLength(1);
    expect(JSON.parse(changed[0] ?? '')).toStrictEqual(settings.read());
    expect(shown).toStrictEqual(changed);
  });

  test("Given a harness's path, caches, folders never read and variables, when they are set, then the file holds each once, the user's only, and show says them", async () => {
    await config(['acme-path', '/opt/acme/bin/acme']);
    await config(['cache', 'add', '/home/dev/.sbt']);
    await config(['cache', 'add', '/home/dev/.sbt']);
    await config(['no-read', 'add', '/home/dev/.vault-token']);
    await config(['variable', 'add', 'JAVA_HOME']);
    await config(['link-allow', 'add', '/home/dev/builds']);

    expect(JSON.parse(await readFile(path, 'utf8'))).toStrictEqual({
      harnessPaths: { acme: '/opt/acme/bin/acme' },
      caches: ['/home/dev/.sbt'],
      noRead: ['/home/dev/.vault-token'],
      variables: ['JAVA_HOME'],
      linkAllow: ['/home/dev/builds'],
    });
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    expect(await config(['show'])).toStrictEqual([
      'acme-path   /opt/acme/bin/acme',
      'caches     /home/dev/.sbt',
      'no-read    /home/dev/.vault-token',
      'variables  JAVA_HOME',
      'link-allow /home/dev/builds',
    ]);
  });

  test('Given values set, when they are removed or unset, then they are gone and the rest is kept', async () => {
    await config(['acme-path', '/opt/acme']);
    await config(['variable', 'add', 'JAVA_HOME']);

    await commands.run(
      configArgumentsSchema.parse({ positionals: ['config', 'acme-path'], unset: true }),
    );
    await config(['variable', 'remove', 'JAVA_HOME']);

    expect(settings.read()).toStrictEqual({
      harnessPaths: {},
      caches: [],
      noRead: [],
      variables: [],
      linkAllow: [],
    });
  });

  test('Given a settings file written before link-allow, when it is read, then it reads with none allowed', async () => {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(
      path,
      JSON.stringify({ harnessPaths: {}, caches: [], noRead: [], variables: [] }),
    );

    expect(settings.read().linkAllow).toStrictEqual([]);
  });

  test("Given a relative path, when it is added, then it is made absolute from the terminal's folder", async () => {
    await config(['cache', 'add', 'relative/cache']);

    expect(settings.read().caches).toStrictEqual([join(process.cwd(), 'relative/cache')]);
  });

  test.each([
    ['a harness this Runner does not run', ['codex-path', '/opt/codex']],
    ['a word it does not know', ['colour', 'add', 'red']],
  ])('Given %s, then it is refused with the usage', async (_what, words) => {
    await expect(config(words)).rejects.toThrow(ConfigCommandRefused);
  });

  test.each([
    ['a path with no value', ['acme-path']],
    ['a variable that is not a name', ['variable', 'add', 'NOT A NAME']],
    ['a list with no action', ['cache', 'clear', '/x']],
  ])('Given %s, then nothing is written', async (_what, words) => {
    await expect(config(words)).rejects.toThrow();
    expect(settings.read().variables).toStrictEqual([]);
  });

  test('Given a settings file that is not of its shape, when it is read, then it is refused, never read as none', async () => {
    await config(['variable', 'add', 'JAVA_HOME']);
    await writeFile(path, '{"noRead": "everything"}');

    expect(() => settings.read()).toThrow(MachineSettingsUnreadable);
  });
});
