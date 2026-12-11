import { describe, expect, test } from 'vitest';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { NodeRunnerCli } from '../../src/runner-app/runner-cli/node-runner-cli.adapter';

// The Runner's command as the app runs it: by the Runner's Node and path, with an environment built
// from the app's, never inherited whole.
class ProcessesInMemory extends ProcessUtils {
  ran: ExecOptions | null = null;

  constructor() {
    super(new PauseUtils());
  }

  override execFile(options: ExecOptions): Promise<ExecResult> {
    this.ran = options;
    return Promise.resolve({
      code: 0,
      stdout: 'Done.\n',
      stderr: '(node:4242) Warning: Ignoring extra certs\n',
    });
  }
}

describe('the Runner’s command run by the app (D157)', () => {
  test('Given a terminal holding a token, when a command is run with a value given, then it gets what the service manager, npm and the proxies need, the data directory and the value — never the token', async () => {
    const processes = new ProcessesInMemory();
    const cli = new NodeRunnerCli(
      processes,
      {
        url: null,
        login: false,
        packaged: false,
        node: '/usr/bin/node',
        script: '/opt/runner/bundle/main.js',
        updateFeed: null,
        dashboardServer: null,
        link: null,
      },
      {
        PATH: '/usr/bin',
        HOME: '/Users/bea',
        HTTPS_PROXY: 'http://proxy.acme.example:3128',
        GITHUB_TOKEN: 'ghp_secret',
        TMPDIR: '/tmp',
      },
      { dataDir: '/Users/bea/.tillerly' } as RunnerConfig,
    );

    const result = await cli.run(
      ['service', 'env', '--set', 'GCP_PROJECT'],
      { GCP_PROJECT: 'acme-sandbox' },
      1000,
    );

    expect(result).toEqual({
      ok: true,
      said: 'Done.\n(node:4242) Warning: Ignoring extra certs',
    });
    expect(processes.ran?.file).toBe('/usr/bin/node');
    expect(processes.ran?.args).toEqual([
      '/opt/runner/bundle/main.js',
      'service',
      'env',
      '--set',
      'GCP_PROJECT',
    ]);
    expect(processes.ran?.env).toEqual({
      PATH: '/usr/bin',
      HOME: '/Users/bea',
      HTTPS_PROXY: 'http://proxy.acme.example:3128',
      TMPDIR: '/tmp',
      TILLERLY_DATA_DIR: '/Users/bea/.tillerly',
      ELECTRON_RUN_AS_NODE: '1',
      GCP_PROJECT: 'acme-sandbox',
    });
  });

  test('Given a command that warns on its standard error, when what it printed is read, then it is its standard output only: status --json is read whatever Node warned of', async () => {
    const processes = new ProcessesInMemory();
    const cli = new NodeRunnerCli(
      processes,
      {
        url: null,
        login: false,
        packaged: false,
        node: '/usr/bin/node',
        script: '/opt/runner/bundle/main.js',
        updateFeed: null,
        dashboardServer: null,
        link: null,
      },
      { PATH: '/usr/bin' },
      { dataDir: '/Users/bea/.tillerly' } as RunnerConfig,
    );

    expect(await cli.printed(['service', 'status', '--json'], 1000)).toBe('Done.\n');
  });
});
