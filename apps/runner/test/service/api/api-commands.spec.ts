import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../../src/common/json-file.service';
import { OptionalUtils } from '../../../src/common/utils/optional.utils';
import type { RunnerConfig } from '../../../src/config/config.interface';
import type { RunnerEdition } from '../../../src/config/config.types';
import { ApiCommandsService } from '../../../src/service/api/api-commands.service';
import { ApiServiceOutsideApplication } from '../../../src/service/api/api-service.errors';
import type { ApiServicePaths } from '../../../src/service/api/api-service.interface';
import type { ApiCommand } from '../../../src/service/api/api-service.types';
import { apiServiceReportSchema } from '../../../src/service/api/api-service.validators';
import { ApiFilesUtils } from '../../../src/service/api/utils/api-files.utils';
import { ApiPathsUtils } from '../../../src/service/api/utils/api-paths.utils';
import { ApiReportUtils } from '../../../src/service/api/utils/api-report.utils';
import { ServiceManager } from '../../../src/service/service-manager.port';
import { ServiceManagers } from '../../../src/service/service-managers';
import { API_SERVICE } from '../../../src/service/service.constants';
import { ServiceNotInstalled } from '../../../src/service/service.errors';
import type { ServiceState, ServiceUnit } from '../../../src/service/service.interface';
import { ServiceControlUtils } from '../../../src/service/utils/service-control.utils';
import { ServiceInstallUtils } from '../../../src/service/utils/service-install.utils';
import { ServiceProgramUtils } from '../../../src/service/utils/service-program.utils';
import { hostOf } from '../service-host';

// tillerly-runner api install, uninstall, status, start, stop and restart, over a service
// manager that keeps the service in memory: installed from the application only, its program the
// application's binary on the Runner's bundle given api --service, its variables nothing secret.

class ManagerInMemory extends ServiceManager {
  readonly platform = 'darwin';
  unit: ServiceUnit | null = null;
  enabled = true;
  readonly asked: string[] = [];

  install(unit: ServiceUnit): Promise<void> {
    this.asked.push('install');
    this.unit = unit;
    return Promise.resolve();
  }

  write(unit: ServiceUnit): Promise<void> {
    this.unit = unit;
    return Promise.resolve();
  }

  start(): Promise<void> {
    this.asked.push('start');
    this.enabled = true;
    return Promise.resolve();
  }

  stop(): Promise<void> {
    this.asked.push('stop');
    this.enabled = false;
    return Promise.resolve();
  }

  restart(): Promise<void> {
    this.asked.push('restart');
    return Promise.resolve();
  }

  uninstall(): Promise<boolean> {
    const there = this.unit !== null;
    this.unit = null;
    return Promise.resolve(there);
  }

  retireFormer(): Promise<boolean> {
    return Promise.resolve(false);
  }

  state(): Promise<ServiceState> {
    return Promise.resolve({
      installed: this.unit !== null,
      enabled: this.enabled,
      running: this.unit !== null && this.enabled,
      file: '/Users/bea/Library/LaunchAgents/app.tillerly.desktop.api.plist',
      logs: '/Users/bea/Library/Logs/Tillerly/api.log',
      environment: this.unit?.environment ?? {},
      lingering: null,
      former: false,
    });
  }
}

const APP = '/Applications/Tillerly.app/Contents';
let dataDir: string;
let manager: ManagerInMemory;
let paths: ApiServicePaths;
const files = new JsonFileService();

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl2-commands-'));
  manager = new ManagerInMemory();
  paths = new ApiPathsUtils().pathsOf(
    `${APP}/MacOS/Tillerly`,
    dataDir,
    `${APP}/Resources/app.asar/bundle`,
  );
});

afterEach(() => rm(dataDir, { recursive: true, force: true }));

const commandsIn = (edition: RunnerEdition) =>
  new ApiCommandsService(
    new ServiceManagers([manager]),
    new ServiceInstallUtils(new ServiceProgramUtils(new OptionalUtils(), API_SERVICE)),
    new ServiceControlUtils(API_SERVICE),
    new ApiReportUtils(),
    new ApiFilesUtils(files),
    paths,
    { edition, dataDir } as RunnerConfig,
    hostOf({
      node: `${APP}/MacOS/Tillerly`,
      script: `${APP}/Resources/app.asar/bundle/main.js`,
      environment: {
        PATH: '/usr/bin:/bin',
        LANG: 'en_GB.UTF-8',
        ELECTRON_RUN_AS_NODE: '1',
        GITHUB_TOKEN: 'ghp_secret',
      },
    }),
  );

const run = (edition: RunnerEdition, command: ApiCommand, json = false) =>
  commandsIn(edition).run({ positionals: ['api', command], json });

describe('tillerly-runner api', () => {
  test("Given the application, when the API's service is installed, then it runs the application's binary as Node on the Runner's bundle with api --service, recording the application's folder and nothing secret", async () => {
    const lines = await run('application', 'install');

    expect(manager.unit).toEqual({
      program: [
        `${APP}/MacOS/Tillerly`,
        `${APP}/Resources/app.asar/bundle/main.js`,
        'api',
        '--service',
      ],
      environment: {
        PATH: '/usr/bin:/bin',
        LANG: 'en_GB.UTF-8',
        ELECTRON_RUN_AS_NODE: '1',
        TILLERLY_DATA_DIR: dataDir,
      },
    });
    expect(lines[0]).toBe('Installed and started.');
    expect(lines.join('\n')).not.toContain('ghp_secret');
  });

  test("Given development, when the API's service is installed, then it is refused: npm run dev runs the API there", async () => {
    await expect(run('development', 'install')).rejects.toThrow(ApiServiceOutsideApplication);
    expect(manager.unit).toBeNull();
  });

  test('Given no service, when it is started, stopped or restarted, then it is refused, naming the command that installs it', async () => {
    for (const command of ['start', 'stop', 'restart'] as const) {
      await expect(run('application', command)).rejects.toThrow(ServiceNotInstalled);
      await expect(run('application', command)).rejects.toThrow('tillerly-runner api install');
    }
  });

  test('Given the service installed, its URL chosen by the version that started it and its last start failed, when status --json is read, then the application reads them in one line', async () => {
    await run('application', 'install');
    const files_ = new ApiFilesUtils(files);
    await files_.writeEndpoint(paths, { url: 'http://127.0.0.1:53111', version: '0.5.1' });
    const failure = {
      kind: 'migration' as const,
      firstLine: 'Migration x failed: ERROR: y',
      backup: '/b/1',
    };
    await files_.writeFailure(paths, failure);

    const [line] = await run('application', 'status', true);

    expect(apiServiceReportSchema.parse(JSON.parse(line))).toEqual({
      installed: true,
      enabled: true,
      running: true,
      logs: '/Users/bea/Library/Logs/Tillerly/api.log',
      url: 'http://127.0.0.1:53111',
      version: '0.5.1',
      failure,
      waiting: null,
    });
    expect(await run('application', 'status')).toContain(
      'Last start  failed (migration): Migration x failed: ERROR: y',
    );
  });

  test('Given the service installed and its start waiting for the system’s keychain, when status is read, then the application reads what it waits for and why, and the person reads that it waits for the keychain', async () => {
    await run('application', 'install');
    const files_ = new ApiFilesUtils(files);
    await files_.writeEndpoint(paths, { url: 'http://127.0.0.1:53111', version: '0.5.1' });
    const waiting = { for: 'keychain' as const, firstLine: 'unlock prompt was dismissed' };
    await files_.writeWaiting(paths, waiting);

    const [line] = await run('application', 'status', true);

    expect(apiServiceReportSchema.parse(JSON.parse(line))).toMatchObject({
      failure: null,
      waiting,
    });
    expect(await run('application', 'status')).toContain(
      'Last start  waiting for the system keychain to be unlocked: unlock prompt was dismissed',
    );
    await files_.clearWaiting(paths);
  });

  test('Given a status written by a service of before the wait — no waiting field —, when the application reads it, then nothing is waited for', () => {
    const before = {
      installed: true,
      enabled: true,
      running: true,
      logs: '/Users/bea/Library/Logs/Tillerly/api.log',
      url: 'http://127.0.0.1:53111',
      version: '0.5.0',
      failure: null,
    };

    expect(apiServiceReportSchema.parse(before).waiting).toBeNull();
  });

  test('Given the service installed, when it is stopped, started, restarted and uninstalled, then each is asked of its manager, and its data is kept', async () => {
    await run('application', 'install');

    expect(await run('application', 'stop')).toEqual([
      'Stopped: it stays stopped, at login too, until tillerly-runner api start.',
    ]);
    expect((await run('application', 'start'))[0]).toBe('Started: it starts at every login again.');
    expect((await run('application', 'restart'))[0]).toBe('Restarted.');
    expect(await run('application', 'uninstall')).toEqual([
      'Stopped and removed. Its data is kept in the application’s folder.',
    ]);
    expect(await run('application', 'status')).toEqual([
      'Not installed. Tillerly Desktop installs it at its start.',
    ]);
    expect(manager.asked).toEqual(['install', 'stop', 'start', 'restart']);
  });
});
