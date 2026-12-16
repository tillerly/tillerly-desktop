import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import type { RunnerConfig, RunnerHost } from '../../src/config/config.interface';
import { credentialsPathOf } from '../../src/config/runner-config';
import { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ServiceCommandsService } from '../../src/service/service-commands.service';
import { ServiceProgramUtils } from '../../src/service/utils/service-program.utils';
import { ServiceManager } from '../../src/service/service-manager.port';
import { ServiceManagers } from '../../src/service/service-managers';
import {
  ServiceNotInstalled,
  ServicePlatformUnsupported,
  ServiceRunnerNotPaired,
  ServiceVariableNotSet,
  ServiceVariableReserved,
} from '../../src/service/service.errors';
import type {
  ServiceRequest,
  ServiceState,
  ServiceUnit,
} from '../../src/service/service.interface';
import type { ServiceCommand } from '../../src/service/service.types';
import { ServiceControlUtils } from '../../src/service/utils/service-control.utils';
import { ServiceEnvironmentUtils } from '../../src/service/utils/service-environment.utils';
import { ServiceFileUtils } from '../../src/service/utils/service-file.utils';
import { ServiceInstallUtils } from '../../src/service/utils/service-install.utils';
import { ServiceReportUtils } from '../../src/service/utils/service-report.utils';
import { hostOf } from './service-host';
import { RUNNER_SERVICES } from '../../src/service/service.constants';

// The Runner's service as the application writes and drives it (D157, D200) — install, start, stop,
// restart and env, and its report —, over a service manager that keeps the service in memory: what
// each refuses, what it writes, and what it says — the variables by their names, the pairing by its
// control plane, never a value or a token.

const URL = 'https://tillerly.acme.example';
const TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';

// launchd as the test sees it: the unit written, whether it starts at login, and whether it runs.
class ManagerInMemory extends ServiceManager {
  readonly platform = 'darwin';
  unit: ServiceUnit | null = null;
  enabled = true;
  // A service of the Runner's former name (D124), and the order the commands were asked in.
  former = false;
  readonly asked: string[] = [];

  install(unit: ServiceUnit): Promise<void> {
    this.asked.push('install');
    this.unit = unit;
    this.enabled = true;
    return Promise.resolve();
  }

  write(unit: ServiceUnit): Promise<void> {
    this.asked.push('write');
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
    this.enabled = true;
    return Promise.resolve();
  }

  uninstall(): Promise<boolean> {
    const there = this.unit !== null;
    this.unit = null;
    return Promise.resolve(there);
  }

  retireFormer(): Promise<boolean> {
    this.asked.push('retireFormer');
    const there = this.former;
    this.former = false;
    return Promise.resolve(there);
  }

  state(): Promise<ServiceState> {
    return Promise.resolve({
      installed: this.unit !== null,
      enabled: this.enabled,
      running: this.unit !== null && this.enabled,
      file: '/Users/bea/Library/LaunchAgents/tillerly.runner.plist',
      logs: '/Users/bea/Library/Logs/tillerly-runner.log',
      environment: this.unit?.environment ?? {},
      lingering: null,
      former: this.former,
    });
  }
}

let dataDir: string;
let manager: ManagerInMemory;
const files = new JsonFileService();

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'atw-service-data-'));
  manager = new ManagerInMemory();
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

// What a command is asked with: env's names to set and to remove, those not named empty, and the
// process it writes the service from.
interface AskedOptions {
  set?: string[];
  unset?: string[];
  host?: RunnerHost;
}

const asked = (command: ServiceCommand, options: AskedOptions = {}): ServiceRequest => ({
  command,
  set: options.set ?? [],
  unset: options.unset ?? [],
  host: options.host ?? hostOf(),
});

const commandsWith = (config: RunnerConfig) =>
  new ServiceCommandsService(
    new ServiceManagers([manager]),
    new ServiceInstallUtils(
      new ServiceProgramUtils(new OptionalUtils(), RUNNER_SERVICES.development),
    ),
    new ServiceControlUtils(),
    new ServiceEnvironmentUtils(
      new ServiceProgramUtils(new OptionalUtils(), RUNNER_SERVICES.development),
    ),
    new ServiceReportUtils(),
    new ServiceFileUtils(),
    files,
    config,
  );

const commandsOn = (platform: NodeJS.Platform = 'darwin') =>
  commandsWith({ dataDir, platform } as RunnerConfig);

const credentials = () =>
  new RunnerCredentialsUtils(
    { credentialsPath: credentialsPathOf(dataDir) } as RunnerConfig,
    files,
  );
const paired = () => credentials().write({ url: URL, token: TOKEN });

// A service installed, then given one variable of the member's, HTTPS_PROXY, from the process's.
const installedWithProxy = async (): Promise<void> => {
  await commandsOn().run(asked('install'));
  await commandsOn().run(asked('env', { set: ['HTTPS_PROXY'] }));
};

describe('install', () => {
  test('Given a Runner paired, when its service is installed, then it is written for this data directory with a few variables of the process, and the facts said name no value nor token', async () => {
    await paired();

    const lines = await commandsOn().run(asked('install'));

    expect(manager.unit?.environment).toEqual({
      PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
      LANG: 'en_GB.UTF-8',
      TILLERLY_DATA_DIR: dataDir,
    });
    expect(lines[0]).toBe('Installed and started.');
    expect(lines).toContain(`Paired      with ${URL}`);
    expect(lines).toContain('Variables   LANG, PATH, TILLERLY_DATA_DIR');
    const said = lines.join('\n');
    expect(said).not.toContain(TOKEN);
    expect(said).not.toContain('proxy.acme.example');
    expect(said).not.toContain('ghp_secret');
  });

  test("Given a service of the Runner's former name (D124), when the service is installed, then the former is removed first: one Runner holds the pairing", async () => {
    await paired();
    manager.former = true;

    const lines = await commandsOn().run(asked('install'));

    expect(manager.asked).toEqual(['retireFormer', 'install']);
    expect(lines.some((line) => line.includes('former name'))).toBe(false);
  });

  test('Given a Runner not paired, when its service is installed, then it is refused and nothing is written', async () => {
    await expect(commandsOn().run(asked('install'))).rejects.toThrow(ServiceRunnerNotPaired);
    expect(manager.unit).toBeNull();
  });

  test('Given Windows, when the service is installed, then it is refused: there is no service there', async () => {
    await paired();

    await expect(commandsOn('win32').run(asked('install'))).rejects.toThrow(
      ServicePlatformUnsupported,
    );
  });
});

describe('start, stop and restart (D157)', () => {
  test('Given no service, when it is started, stopped or restarted, then each is refused, saying the application installs it', async () => {
    for (const command of ['start', 'stop', 'restart'] as const) {
      await expect(commandsOn().run(asked(command))).rejects.toThrow(ServiceNotInstalled);
    }
    expect(manager.asked).toEqual([]);
  });

  test('Given a service, when it is stopped, then it stays stopped until start, and its report says so; started, it runs and starts at login again', async () => {
    await paired();
    await commandsOn().run(asked('install'));

    expect(await commandsOn().run(asked('stop'))).toEqual([
      'Stopped: it stays stopped, at login too, until it is started.',
    ]);
    expect(await commandsOn().report()).toMatchObject({
      installed: true,
      enabled: false,
      running: false,
    });
    const started = await commandsOn().run(asked('start'));

    expect(started[0]).toBe('Started: it starts at every login again.');
    expect(started).toContain('Running     yes');
    expect(started).toContain(`Paired      with ${URL}`);
    expect(manager.asked).toEqual(['retireFormer', 'install', 'stop', 'start']);
  });

  test('Given a service, when it is restarted, then its manager restarts it and the facts are said', async () => {
    await paired();
    await commandsOn().run(asked('install'));

    const lines = await commandsOn().run(asked('restart'));

    expect(lines[0]).toBe('Restarted.');
    expect(lines).toContain('Running     yes');
    expect(manager.asked.at(-1)).toBe('restart');
  });
});

describe('the report of the service (D157, RA-b)', () => {
  test('Given a service with a variable of the member, when it is reported, then it says the service, its pairing and the variable by its name, never a value nor the token', async () => {
    await paired();
    await installedWithProxy();

    const report = await commandsOn().report();

    expect(report).toMatchObject({
      installed: true,
      enabled: true,
      running: true,
      dataDir,
      variables: ['HTTPS_PROXY'],
      paired: true,
      controlPlane: URL,
    });
    expect(report.pairedAt).not.toBeNull();
    expect(JSON.stringify(report)).not.toContain(TOKEN);
    expect(JSON.stringify(report)).not.toContain('proxy.acme.example');
  });

  test("Given a service installed for one data directory, when it is reported by an application with another, then it says the service's data directory and its pairing", async () => {
    await paired();
    await commandsOn().run(asked('install'));
    const elsewhere = commandsWith({
      dataDir: join(dataDir, 'another'),
      platform: 'darwin',
    } as RunnerConfig);

    expect(await elsewhere.report()).toMatchObject({ dataDir, paired: true, controlPlane: URL });
  });

  test('Given a service whose Runner was revoked since, when it is reported, then it says it is not paired, its pairing forgotten', async () => {
    await paired();
    await commandsOn().run(asked('install'));
    await credentials().remove();

    expect(await commandsOn().report()).toMatchObject({
      installed: true,
      paired: false,
      controlPlane: null,
      pairedAt: null,
      pairingForgotten: true,
    });
  });

  test('Given a service left behind by an installation whose data folder is gone, when it is reported, then it is not paired and no pairing was forgotten', async () => {
    await paired();
    await commandsOn().run(asked('install'));
    await rm(dataDir, { recursive: true });

    expect(await commandsOn().report()).toMatchObject({
      installed: true,
      paired: false,
      pairingForgotten: false,
    });
  });

  test('Given no service and no pairing, when it is reported, then it says neither', async () => {
    const report = await commandsOn().report();

    expect(report).toMatchObject({ installed: false, paired: false, controlPlane: null });
    expect(report.pairedAt).toBeNull();
  });
});

describe('env (D157)', () => {
  test("Given a service with a variable of the member, when one is set and the other unset, then it is written again with the process's value, the rest as recorded, and its facts name no value", async () => {
    await paired();
    await installedWithProxy();

    const lines = await commandsOn().run(
      asked('env', {
        set: ['GCP_PROJECT'],
        unset: ['HTTPS_PROXY'],
        host: hostOf({
          environment: { PATH: '/usr/bin', GCP_PROJECT: 'acme-sandbox', HOME: '/Users/bea' },
        }),
      }),
    );

    expect(manager.unit?.environment).toEqual({
      PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
      LANG: 'en_GB.UTF-8',
      TILLERLY_DATA_DIR: dataDir,
      GCP_PROJECT: 'acme-sandbox',
    });
    expect(manager.asked.at(-1)).toBe('install');
    expect(lines[0]).toBe('Its variables changed: it was written again and restarted.');
    expect(lines.join('\n')).not.toContain('acme-sandbox');
  });

  test('Given a service, when the variables the service records itself are changed, or one is set with no value given, then each is refused and nothing is written', async () => {
    await paired();
    await commandsOn().run(asked('install'));
    const before = manager.unit;

    await expect(commandsOn().run(asked('env', { unset: ['PATH'] }))).rejects.toThrow(
      ServiceVariableReserved,
    );
    await expect(commandsOn().run(asked('env', { set: ['TILLERLY_DATA_DIR'] }))).rejects.toThrow(
      ServiceVariableReserved,
    );
    await expect(commandsOn().run(asked('env', { set: ['GCP_PROJECT'] }))).rejects.toThrow(
      new ServiceVariableNotSet(['GCP_PROJECT']).message,
    );
    expect(manager.unit).toBe(before);
  });

  test('Given a service stopped until start, when a variable is unset, then it is written again and not started: a stop lasts until start, and it says so', async () => {
    await paired();
    await installedWithProxy();
    await commandsOn().run(asked('stop'));

    const lines = await commandsOn().run(asked('env', { unset: ['HTTPS_PROXY'] }));

    expect(manager.asked.at(-1)).toBe('write');
    expect(manager.enabled).toBe(false);
    expect(manager.unit?.environment).not.toHaveProperty('HTTPS_PROXY');
    expect(lines[0]).toBe(
      'Its variables changed: it was written again, and stays stopped until it is started.',
    );
  });

  test('Given no service, when its variables are changed, then it is refused', async () => {
    await expect(commandsOn().run(asked('env', { set: ['HTTPS_PROXY'] }))).rejects.toThrow(
      ServiceNotInstalled,
    );
  });
});
