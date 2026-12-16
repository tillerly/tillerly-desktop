import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Readable } from 'node:stream';
import { describe, expect, test } from 'vitest';
import type { SpawnPlace } from '../../src/common/common.interface';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { NodeRunnerCli } from '../../src/app/runner-cli/node-runner-cli.adapter';
import type { RunnerProgram } from '../../src/app/runner-app.interface';
import type { AppOptions } from '../../src/app/runner-app.types';

// The Runner's pairing as the app runs it (D157, D200): the application's binary as Node on the
// Runner of its bundles — or the Runner the end-to-end tests stand in —, with an environment built
// from the app's, never inherited whole; what it said is its last lines.

// What the pairing was started with: the program, its arguments and its environment. The process
// started in its place is a Node that says two lines and ends.
class ProcessesInMemory extends ProcessUtils {
  spawned: { file: string; args: string[]; env: NodeJS.ProcessEnv | undefined } | null = null;

  constructor() {
    super(new PauseUtils());
  }

  override spawnGroup(
    file: string,
    args: readonly string[],
    place: SpawnPlace,
  ): ChildProcessByStdio<null, Readable, Readable> {
    this.spawned = { file, args: Array.from(args), env: place.env };
    return spawn(
      process.execPath,
      ['-e', 'console.log("Paired with the control plane."); console.error("Stopped.")'],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
  }
}

const optionsWith = (testRunner: RunnerProgram | null): AppOptions => ({
  url: null,
  login: false,
  packaged: false,
  node: '/acme/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
  bundleDir: '/acme/apps/desktop/bundle',
  updateFeed: null,
  repairAfterMs: null,
  dashboardServer: null,
  link: null,
  testRunner,
});

const cliWith = (processes: ProcessesInMemory, testRunner: RunnerProgram | null) =>
  new NodeRunnerCli(
    processes,
    optionsWith(testRunner),
    {
      PATH: '/usr/bin',
      HOME: '/Users/bea',
      HTTPS_PROXY: 'http://proxy.acme.example:3128',
      GITHUB_TOKEN: 'ghp_secret',
      TMPDIR: '/tmp',
    },
    { dataDir: '/Users/bea/.tillerly' } as RunnerConfig,
  );

describe('the Runner’s pairing run by the app (D157)', () => {
  test('Given an app holding a token in its environment, when the Runner is paired, then its binary runs the Runner of its bundles with the control plane, and the Runner gets what the service manager, npm and the proxies need, the data directory and Electron’s run as Node — never the token', async () => {
    const processes = new ProcessesInMemory();

    const result = await cliWith(processes, null).pair('https://tillerly.acme.example').ended;

    expect(processes.spawned).toEqual({
      file: '/acme/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
      args: [
        '/acme/apps/desktop/bundle/runner/main.js',
        '--url',
        'https://tillerly.acme.example',
        '--no-browser',
      ],
      env: {
        PATH: '/usr/bin',
        HOME: '/Users/bea',
        HTTPS_PROXY: 'http://proxy.acme.example:3128',
        TMPDIR: '/tmp',
        TILLERLY_DATA_DIR: '/Users/bea/.tillerly',
        ELECTRON_RUN_AS_NODE: '1',
      },
    });
    expect(result.ok).toBe(true);
    expect(result.said.split('\n').sort()).toEqual(['Paired with the control plane.', 'Stopped.']);
  });

  test('Given the Runner the end-to-end tests stand in, when the Runner is paired, then its Node and its script are run instead of the bundles’', async () => {
    const processes = new ProcessesInMemory();

    await cliWith(processes, {
      node: '/usr/local/bin/node',
      script: '/acme/e2e/runner/main.js',
    }).pair('http://127.0.0.1:4191').ended;

    expect(processes.spawned?.file).toBe('/usr/local/bin/node');
    expect(processes.spawned?.args).toEqual([
      '/acme/e2e/runner/main.js',
      '--url',
      'http://127.0.0.1:4191',
      '--no-browser',
    ]);
  });
});
