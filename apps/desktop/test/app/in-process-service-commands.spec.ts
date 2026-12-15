// The services' commands run in the application's main process (D200): each service written from a
// host built of a few of the application's variables, its data directory, Electron's run as Node and
// the values the request sets — never the rest of its environment —; a refusal answered by its
// message, the lines a command said by its last six.
import { describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig, RunnerHost } from '../../src/config/config.interface';
import { InProcessServiceCommands } from '../../src/app/service-commands/in-process-service-commands.adapter';
import { ApiCommandsService } from '../../src/service/api/api-commands.service';
import type { ApiStep } from '../../src/service/api/api-service.types';
import { ApiFilesUtils } from '../../src/service/api/utils/api-files.utils';
import { ApiPathsUtils } from '../../src/service/api/utils/api-paths.utils';
import { ApiReportUtils } from '../../src/service/api/utils/api-report.utils';
import { ServiceCommandsService } from '../../src/service/service-commands.service';
import { ServiceManagers } from '../../src/service/service-managers';
import { API_SERVICE, RUNNER_SERVICES } from '../../src/service/service.constants';
import { ServiceNotInstalled } from '../../src/service/service.errors';
import type { ServiceRequest } from '../../src/service/service.interface';
import { ServiceControlUtils } from '../../src/service/utils/service-control.utils';
import { ServiceEnvironmentUtils } from '../../src/service/utils/service-environment.utils';
import { ServiceFileUtils } from '../../src/service/utils/service-file.utils';
import { ServiceInstallUtils } from '../../src/service/utils/service-install.utils';
import { ServiceProgramUtils } from '../../src/service/utils/service-program.utils';
import { ServiceReportUtils } from '../../src/service/utils/service-report.utils';

const BINARY = '/Applications/Tillerly.app/Contents/MacOS/Tillerly';
const BUNDLE = '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle';
const DATA_DIR = '/Users/bea/Library/Application Support/Tillerly';
const CONFIG = { dataDir: DATA_DIR, platform: 'darwin', edition: 'application' } as RunnerConfig;

// The process the application runs in, read once: its own environment is RunnerHost's, whole.
const HOST: RunnerHost = {
  platform: 'darwin',
  homeDir: '/Users/bea',
  uid: 501,
  user: 'bea',
  node: BINARY,
  bundleDir: BUNDLE,
  environment: { PATH: '/usr/bin:/bin', GITHUB_TOKEN: 'ghp_secret' },
};

// The application's environment: what the services may be given, and secrets they never are.
const APP_ENVIRONMENT = {
  PATH: '/usr/bin:/bin',
  HOME: '/Users/bea',
  LANG: 'en_GB.UTF-8',
  HTTPS_PROXY: 'http://proxy.acme.example:3128',
  GITHUB_TOKEN: 'ghp_secret',
  DATABASE_URL: 'postgresql://someone:secret@example/acme',
  TMPDIR: undefined,
};

// The environment every command's host holds: the application's own few, its data directory and
// Electron's run as Node.
const CHILD_ENVIRONMENT = {
  PATH: '/usr/bin:/bin',
  HOME: '/Users/bea',
  LANG: 'en_GB.UTF-8',
  HTTPS_PROXY: 'http://proxy.acme.example:3128',
  TILLERLY_DATA_DIR: DATA_DIR,
  ELECTRON_RUN_AS_NODE: '1',
};

// The Runner's service's commands, as the test answers them: each request kept, answered by the lines
// or the refusal the test chose.
class RunnerServiceRecorded extends ServiceCommandsService {
  readonly asked: ServiceRequest[] = [];
  answer: () => Promise<string[]> = () => Promise.resolve([]);

  constructor() {
    const programs = new ServiceProgramUtils(new OptionalUtils(), RUNNER_SERVICES.application);
    super(
      new ServiceManagers([]),
      new ServiceInstallUtils(programs),
      new ServiceControlUtils(),
      new ServiceEnvironmentUtils(programs),
      new ServiceReportUtils(),
      new ServiceFileUtils(),
      new JsonFileService(),
      CONFIG,
    );
  }

  override run(request: ServiceRequest): Promise<string[]> {
    this.asked.push(request);
    return this.answer();
  }
}

// The API's service's steps, as the test answers them: each step and its host kept.
class ApiServiceRecorded extends ApiCommandsService {
  readonly asked: { step: ApiStep; host: RunnerHost }[] = [];

  constructor() {
    super(
      new ServiceManagers([]),
      new ServiceInstallUtils(new ServiceProgramUtils(new OptionalUtils(), API_SERVICE)),
      new ServiceControlUtils(),
      new ApiReportUtils(),
      new ApiFilesUtils(new JsonFileService()),
      new ApiPathsUtils().pathsOf(BINARY, DATA_DIR, BUNDLE),
      CONFIG,
    );
  }

  override run(step: ApiStep, host: RunnerHost): Promise<string[]> {
    this.asked.push({ step, host });
    return Promise.resolve(['Restarted.']);
  }
}

const commandsOf = (runner: RunnerServiceRecorded, api: ApiServiceRecorded) =>
  new InProcessServiceCommands(runner, api, new ErrorUtils(), APP_ENVIRONMENT, CONFIG, HOST);

describe('the services’ commands run in the application (D200)', () => {
  test('Given a variable set and one removed, when the Runner’s service is written again, then its command is given their names, and a host holding the value beside the application’s few variables, its data directory and Electron’s run as Node — nothing else of its environment', async () => {
    const runner = new RunnerServiceRecorded();

    await commandsOf(runner, new ApiServiceRecorded()).runner({
      command: 'env',
      set: [{ name: 'GCP_PROJECT', value: 'acme-sandbox' }],
      unset: ['HTTPS_PROXY'],
    });

    expect(runner.asked).toEqual([
      {
        command: 'env',
        set: ['GCP_PROJECT'],
        unset: ['HTTPS_PROXY'],
        host: {
          platform: 'darwin',
          homeDir: '/Users/bea',
          uid: 501,
          user: 'bea',
          node: BINARY,
          bundleDir: BUNDLE,
          environment: {
            PATH: '/usr/bin:/bin',
            HOME: '/Users/bea',
            LANG: 'en_GB.UTF-8',
            HTTPS_PROXY: 'http://proxy.acme.example:3128',
            TILLERLY_DATA_DIR: DATA_DIR,
            ELECTRON_RUN_AS_NODE: '1',
            GCP_PROJECT: 'acme-sandbox',
          },
        },
      },
    ]);
  });

  test('Given a step of the API’s service, when it is run, then its host holds the application’s few variables, its data directory and Electron’s run as Node, and no secret', async () => {
    const api = new ApiServiceRecorded();

    const result = await commandsOf(new RunnerServiceRecorded(), api).api('restart');

    expect(api.asked.map((asked) => asked.step)).toEqual(['restart']);
    expect(api.asked[0]?.host.environment).toEqual(CHILD_ENVIRONMENT);
    expect(result).toEqual({ ok: true, said: 'Restarted.' });
  });

  test('Given a command refused, when it is run, then it did not, and what it said is the refusal’s message', async () => {
    const runner = new RunnerServiceRecorded();
    runner.answer = () => Promise.reject(new ServiceNotInstalled());

    const result = await commandsOf(runner, new ApiServiceRecorded()).runner({
      command: 'stop',
      set: [],
      unset: [],
    });

    expect(result).toEqual({
      ok: false,
      said: 'Not installed: Tillerly Desktop installs it once this machine is paired',
    });
  });

  test('Given a command that said many lines, when it is run, then what it said is its last six lines that are not blank, their trailing spaces cut', async () => {
    const runner = new RunnerServiceRecorded();
    runner.answer = () =>
      Promise.resolve([
        'Restarted.',
        'one',
        '',
        'two  ',
        'three',
        '   ',
        'four',
        'five',
        'six',
        '',
      ]);

    const result = await commandsOf(runner, new ApiServiceRecorded()).runner({
      command: 'restart',
      set: [],
      unset: [],
    });

    expect(result).toEqual({ ok: true, said: 'one\ntwo\nthree\nfour\nfive\nsix' });
  });
});
