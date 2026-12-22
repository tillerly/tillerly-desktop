import { describe, expect, test } from 'vitest';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { CommandServiceCommands } from '../../src/app/service-commands/command-service-commands.adapter';
import type { AppOptions } from '../../src/app/runner-app.types';
// The services of the Runner the end-to-end tests stand in (D200): its own commands, run by its Node
// with the values set in their environment only, what they said kept, their reports read by their
// schemas — and a report that does not read refused.

// The processes, recording what was run and answering what each command is given, in order; a
// command beyond them fails the test.
class ProcessesAnswering extends ProcessUtils {
  readonly ran: ExecOptions[] = [];

  constructor(private readonly answers: ExecResult[]) {
    super(new PauseUtils());
  }

  override execFile(options: ExecOptions): Promise<ExecResult> {
    this.ran.push(options);
    const answer = this.answers.at(this.ran.length - 1);
    return answer === undefined
      ? Promise.reject(new Error(`Not expected: ${options.args.join(' ')}`))
      : Promise.resolve(answer);
  }
}

const CONFIG = { dataDir: '/home/bea/.tillerly' } as RunnerConfig;
const APP_ENVIRONMENT = { PATH: '/usr/bin', GITHUB_TOKEN: 'secret-token', LANG: 'en_US.UTF-8' };
const PROGRAM = { node: '/usr/bin/node', script: '/repo/e2e/vendors/fake-runner.mts' };
const REPORT = {
  installed: true,
  enabled: true,
  running: true,
  logs: '/home/bea/Library/Logs/tillerly-runner.log',
  dataDir: '/home/bea/.tillerly',
  variables: [],
  paired: true,
  controlPlane: 'http://127.0.0.1:4100',
  pairedAt: '2026-12-15T10:00:00.000Z',
  pairingForgotten: false,
};

const OPTIONS: AppOptions = {
  url: null,
  login: false,
  packaged: false,
  node: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
  bundleDir: '/repo/apps/desktop/bundle',
  testRunner: PROGRAM,
  updateFeed: null,
  repairAfterMs: null,
  translated: false,
  dashboardServer: null,
  link: null,
};

const servicesOf = (processes: ProcessesAnswering): CommandServiceCommands =>
  new CommandServiceCommands(processes, new JsonUtils(), OPTIONS, APP_ENVIRONMENT, CONFIG);

describe("The test Runner's services (D200)", () => {
  test('Given env with a variable set and one unset, when it is run, then the command names them and only the value set reaches its environment, beside the data directory and the variables kept', async () => {
    const processes = new ProcessesAnswering([
      { code: 0, stdout: 'Its variables changed.\n', stderr: '' },
    ]);

    const result = await servicesOf(processes).runner({
      command: 'env',
      set: [{ name: 'HTTPS_PROXY', value: 'http://proxy:3128' }],
      unset: ['NO_PROXY'],
    });

    expect(result).toEqual({ ok: true, said: 'Its variables changed.' });
    expect(processes.ran[0]?.file).toBe('/usr/bin/node');
    expect(processes.ran[0]?.args).toEqual([
      '/repo/e2e/vendors/fake-runner.mts',
      'service',
      'env',
      '--set',
      'HTTPS_PROXY',
      '--unset',
      'NO_PROXY',
    ]);
    expect(processes.ran[0]?.env).toEqual({
      PATH: '/usr/bin',
      LANG: 'en_US.UTF-8',
      TILLERLY_DATA_DIR: '/home/bea/.tillerly',
      HTTPS_PROXY: 'http://proxy:3128',
    });
  });

  test('Given a step of the API that fails, when it is run, then its last lines are what it said', async () => {
    const processes = new ProcessesAnswering([{ code: 1, stdout: '', stderr: 'Not installed\n' }]);

    expect(await servicesOf(processes).api('start')).toEqual({ ok: false, said: 'Not installed' });
    expect(processes.ran[0]?.args).toEqual(['/repo/e2e/vendors/fake-runner.mts', 'api', 'start']);
  });

  test("Given the service's status printed after a warning, when it is read, then its last line is the report", async () => {
    const processes = new ProcessesAnswering([
      { code: 0, stdout: `(node) a warning\n${JSON.stringify(REPORT)}\n`, stderr: '' },
    ]);

    expect(await servicesOf(processes).runnerReport()).toEqual(REPORT);
    expect(processes.ran[0]?.args).toEqual([
      '/repo/e2e/vendors/fake-runner.mts',
      'service',
      'status',
      '--json',
    ]);
  });

  test('Given an application whose tests name no Runner, when a command is run, then it is refused: the services are the machine’s', async () => {
    const services = new CommandServiceCommands(
      new ProcessesAnswering([]),
      new JsonUtils(),
      {
        url: null,
        login: false,
        packaged: false,
        node: '/n',
        bundleDir: '/b',
        testRunner: null,
        updateFeed: null,
        repairAfterMs: null,
        translated: false,
        dashboardServer: null,
        link: null,
      },
      APP_ENVIRONMENT,
      CONFIG,
    );

    await expect(services.api('start')).rejects.toThrow('No stand-in is named');
  });

  test("Given an API's status that is no report, when it is read, then it is refused, naming the command", async () => {
    const processes = new ProcessesAnswering([{ code: 0, stdout: 'not json\n', stderr: '' }]);

    await expect(servicesOf(processes).apiReport()).rejects.toThrow('api status --json');
  });
});
