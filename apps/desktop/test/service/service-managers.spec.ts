import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { ProcessUtils } from '../../src/common/utils/process.utils';
import { LaunchdServiceManager } from '../../src/service/launchd/launchd-service-manager.adapter';
import { ServiceManagerFailed } from '../../src/service/service.errors';
import type { ServiceIdentity, ServiceUnit } from '../../src/service/service.interface';
import { API_SERVICE, RUNNER_SERVICES } from '../../src/service/service.constants';
import { SystemdServiceManager } from '../../src/service/systemd/systemd-service-manager.adapter';
import { LaunchdPlistUtils } from '../../src/service/utils/launchd-plist.utils';
import { ServiceFileUtils } from '../../src/service/utils/service-file.utils';
import { SystemdUnitUtils } from '../../src/service/utils/systemd-unit.utils';
import { hostOf } from './service-host';
import { noPause as aPauseThatDoesNotWait } from '../common/pause-fixtures';

// launchd's and systemd's service managers (D78), against a launchctl and a systemctl that answer
// as the test scripts: install, uninstall, state, start, stop and restart, the variables they are
// given, the Runner's former name retired (D124), and the application's API's service its own.

// The terminal of hostOf, one variable more.
const withVariable = (name: string, value: string): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(hostOf().environment).concat([[name, value]]));

// The service managers (D78), against a launchctl and a systemctl that answer as the test
// scripts: the commands they run, in order, and what they make of the answers. launchd and systemd
// themselves are tried on the machine (README).

const OK: ExecResult = { code: 0, stdout: '', stderr: '' };
const unit: ServiceUnit = {
  program: ['/node', '/runner/main.js', '--service'],
  environment: { PATH: '/usr/bin', TILLERLY_DATA_DIR: '/data' },
};

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'atw-service-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

// The commands run, and the answer each gets: the first rule matching its command line, else OK.
const processesAnswering = (rules: [RegExp, (() => ExecResult) | ExecResult][] = []) => {
  const ran: string[] = [];
  const environments: (NodeJS.ProcessEnv | undefined)[] = [];
  const processes = {
    execFile: ({ file, args, env }: ExecOptions) => {
      const line = [file].concat(args).join(' ');
      ran.push(line);
      environments.push(env);
      const answer = rules.find(([pattern]) => pattern.test(line))?.[1] ?? OK;
      return Promise.resolve(typeof answer === 'function' ? answer() : answer);
    },
  } as unknown as ProcessUtils;
  return { processes, ran, environments };
};

const noPause = aPauseThatDoesNotWait();

describe('launchd (macOS)', () => {
  const launchdWith = (
    processes: ProcessUtils,
    identity: ServiceIdentity = RUNNER_SERVICES.development,
  ) =>
    new LaunchdServiceManager(
      processes,
      new EnvironmentUtils(),
      noPause,
      new JsonUtils(),
      new ServiceFileUtils(),
      new LaunchdPlistUtils(),
      hostOf({ homeDir: home, uid: 501 }),
      identity,
    );
  const plist = () => join(home, 'Library', 'LaunchAgents', 'tillerly.runner.plist');

  const RUNNING: ExecResult = { code: 0, stdout: '\tstate = running\n\tpid = 42\n', stderr: '' };

  test("Given the service, when it is installed, then its file is the user's only, the one before is booted out, the new one bootstrapped in the login session, and install returns once it runs", async () => {
    const { processes, ran } = processesAnswering([[/launchctl print/, RUNNING]]);

    await launchdWith(processes).install(unit);

    expect((await stat(plist())).mode & 0o777).toBe(0o600);
    expect(await readFile(plist(), 'utf8')).toContain('<string>--service</string>');
    expect(ran).toEqual([
      'launchctl bootout gui/501/tillerly.runner',
      'launchctl enable gui/501/tillerly.runner',
      `launchctl bootstrap gui/501 ${plist()}`,
      'launchctl print gui/501/tillerly.runner',
    ]);
  });

  test('Given a terminal holding a secret, when launchctl and plutil are run, then they are given only what a command of the session needs', async () => {
    const { processes, environments } = processesAnswering([[/launchctl print/, RUNNING]]);
    const launchd = launchdWith(processes);

    await launchd.install(unit);
    await launchd.state();

    expect(environments[0]).toEqual({
      PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
      LANG: 'en_GB.UTF-8',
      HOME: '/Users/bea',
    });
    expect(environments.every((env) => env?.GITHUB_TOKEN === undefined)).toBe(true);
  });

  test('Given launchd starting the Runner a moment after it took the service, when it is installed, then install waits until it runs', async () => {
    let notYet = 3;
    const { processes, ran } = processesAnswering([
      [/launchctl print/, () => (notYet-- > 0 ? OK : RUNNING)],
    ]);

    await launchdWith(processes).install(unit);

    expect(ran.filter((line) => line.includes('print'))).toHaveLength(4);
  });

  test('Given launchd still stopping the service booted out, when it is bootstrapped, then it is asked again until it takes it', async () => {
    let refusals = 2;
    const { processes, ran } = processesAnswering([
      [
        /bootstrap/,
        () =>
          refusals-- > 0
            ? { code: 5, stdout: '', stderr: 'Bootstrap failed: 5: Input/output error' }
            : OK,
      ],
    ]);

    await launchdWith(processes).install(unit);

    expect(ran.filter((line) => line.includes('bootstrap'))).toHaveLength(3);
  });

  test('Given launchd refusing every time — no login session, over SSH —, when the service is installed, then it fails with what launchctl said', async () => {
    const { processes } = processesAnswering([
      [/bootstrap/, { code: 125, stdout: '', stderr: 'Domain does not support specified action' }],
    ]);

    await expect(launchdWith(processes).install(unit)).rejects.toThrow(ServiceManagerFailed);
    await expect(launchdWith(processes).install(unit)).rejects.toThrow(
      'Domain does not support specified action',
    );
  });

  test('Given the service running, when its state is read, then it is installed and running, with the variables of its file', async () => {
    const { processes } = processesAnswering([
      [/launchctl print/, RUNNING],
      [
        /plutil/,
        {
          code: 0,
          stdout: JSON.stringify({
            EnvironmentVariables: { PATH: '/usr/bin', TILLERLY_DATA_DIR: '/d' },
          }),
          stderr: '',
        },
      ],
    ]);
    const launchd = launchdWith(processes);
    await launchd.install(unit);

    expect(await launchd.state()).toEqual({
      installed: true,
      enabled: true,
      running: true,
      file: plist(),
      logs: join(home, 'Library', 'Logs', 'tillerly-runner.log'),
      environment: { PATH: '/usr/bin', TILLERLY_DATA_DIR: '/d' },
      lingering: null,
      former: false,
    });
  });

  test('Given the service ended — a Runner not paired —, when its state is read, then it is installed and not running', async () => {
    const { processes } = processesAnswering([
      [/launchctl print/, { code: 0, stdout: '\tstate = not running\n', stderr: '' }],
    ]);
    const launchd = launchdWith(processes);
    await launchd.install(unit);

    expect(await launchd.state()).toMatchObject({ installed: true, running: false });
  });

  test('Given no service, when its state is read, then it is neither installed nor running, and states no variable', async () => {
    const { processes } = processesAnswering([
      [/launchctl print/, { code: 113, stdout: '', stderr: 'Could not find service' }],
      [/plutil/, { code: 1, stdout: '', stderr: 'file does not exist' }],
    ]);

    expect(await launchdWith(processes).state()).toMatchObject({
      installed: false,
      running: false,
      environment: {},
    });
  });

  test('Given the service, when it is uninstalled, then it is booted out and its file removed; a second time, there was none', async () => {
    const { processes, ran } = processesAnswering();
    const launchd = launchdWith(processes);
    await launchd.install(unit);

    expect(await launchd.uninstall()).toBe(true);
    expect(await launchd.uninstall()).toBe(false);
    expect(ran.at(-1)).toBe('launchctl bootout gui/501/tillerly.runner');
  });

  test('Given the service, when it is stopped, then it is disabled before it is booted out: launchd keeps it stopped at the next login, and its state says so', async () => {
    const { processes, ran } = processesAnswering([
      [
        /print-disabled/,
        {
          code: 0,
          stdout: '\t"tillerly.runner" => disabled\n\t"com.acme" => enabled\n',
          stderr: '',
        },
      ],
    ]);
    const launchd = launchdWith(processes);
    await launchd.install(unit);
    ran.length = 0;

    await launchd.stop();

    expect(ran.slice(0, 2)).toEqual([
      'launchctl disable gui/501/tillerly.runner',
      'launchctl bootout gui/501/tillerly.runner',
    ]);
    expect((await launchd.state()).enabled).toBe(false);
  });

  test('Given the service, when it is written, then its file is written again and launchd is asked nothing: it starts nothing', async () => {
    const { processes, ran } = processesAnswering();

    await launchdWith(processes).write(unit);

    expect(ran).toEqual([]);
    expect((await launchdWith(processes).state()).installed).toBe(true);
  });

  test('Given the Runner still stopping its sessions once booted out, when the service is stopped, then stop returns only once launchd let it go', async () => {
    let stopping = 2;
    const { processes, ran } = processesAnswering([
      [
        /launchctl print gui/,
        () =>
          stopping-- > 0
            ? { code: 0, stdout: '\tstate = SIGTERMed\n', stderr: '' }
            : { code: 113, stdout: '', stderr: 'Could not find service' },
      ],
    ]);

    await launchdWith(processes).stop();

    expect(ran.filter((line) => line.startsWith('launchctl print gui'))).toHaveLength(3);
  });

  test('Given a launchd before macOS 13, which says a disabled service is true, when the state is read, then it is not enabled', async () => {
    const { processes } = processesAnswering([
      [/print-disabled/, { code: 0, stdout: '\t"tillerly.runner" => true\n', stderr: '' }],
    ]);

    expect((await launchdWith(processes).state()).enabled).toBe(false);
  });

  test('Given the service stopped, booted out, when it is started, then it is enabled and bootstrapped, and start returns once it runs', async () => {
    let loaded = false;
    const { processes, ran } = processesAnswering([
      [
        /bootstrap/,
        () => {
          loaded = true;
          return OK;
        },
      ],
      [
        /launchctl print gui/,
        () => (loaded ? RUNNING : { code: 113, stdout: '', stderr: 'Could not find service' }),
      ],
    ]);

    await launchdWith(processes).start();

    expect(ran).toEqual([
      'launchctl enable gui/501/tillerly.runner',
      'launchctl print gui/501/tillerly.runner',
      `launchctl bootstrap gui/501 ${join(home, 'Library', 'LaunchAgents', 'tillerly.runner.plist')}`,
      'launchctl print gui/501/tillerly.runner',
    ]);
  });

  test('Given the service loaded, when it is started or restarted, then launchd is asked to kickstart it — restart with -k, which stops its process first —, never to bootstrap it again', async () => {
    const { processes, ran } = processesAnswering([[/launchctl print gui/, RUNNING]]);
    const launchd = launchdWith(processes);

    await launchd.start();
    await launchd.restart();

    expect(ran.filter((line) => /kickstart|bootstrap/.test(line))).toEqual([
      'launchctl kickstart gui/501/tillerly.runner',
      'launchctl kickstart -k gui/501/tillerly.runner',
    ]);
  });

  test("Given a service of the Runner's former name (D124), when the state is read, then it says so; once retired, it is booted out and its file removed, and a second time there was none", async () => {
    const { processes, ran } = processesAnswering();
    const launchd = launchdWith(processes);
    const former = join(home, 'Library', 'LaunchAgents', 'ai-triage-workflow.runner.plist');
    await new ServiceFileUtils().write(former, '<plist/>');

    expect((await launchd.state()).former).toBe(true);
    expect(await launchd.retireFormer()).toBe(true);
    expect(ran.at(-1)).toBe('launchctl bootout gui/501/ai-triage-workflow.runner');
    expect((await launchd.state()).former).toBe(false);
    expect(await launchd.retireFormer()).toBe(false);
  });

  test("Given the application's API's service, when it is installed, stopped and read, then it is its own label, file and log — never the Runner's of development", async () => {
    const { processes, ran } = processesAnswering([
      [/launchctl print gui/, RUNNING],
      [
        /print-disabled/,
        {
          code: 0,
          stdout: '\t"tillerly.runner" => disabled\n\t"app.tillerly.desktop.api" => enabled\n',
          stderr: '',
        },
      ],
    ]);
    const launchd = launchdWith(processes, API_SERVICE);

    await launchd.install(unit);
    const state = await launchd.state();

    expect(ran.slice(0, 2)).toEqual([
      'launchctl bootout gui/501/app.tillerly.desktop.api',
      'launchctl enable gui/501/app.tillerly.desktop.api',
    ]);
    expect(state.file).toBe(
      join(home, 'Library', 'LaunchAgents', 'app.tillerly.desktop.api.plist'),
    );
    expect(state.logs).toBe(join(home, 'Library', 'Logs', 'Tillerly', 'api.log'));
    expect(state.enabled).toBe(true);
  });

  test("Given the application's Runner, which has no former name, when a service of the former name is there, then it is neither said nor retired", async () => {
    const { processes, ran } = processesAnswering();
    const launchd = launchdWith(processes, RUNNER_SERVICES.application);
    await new ServiceFileUtils().write(
      join(home, 'Library', 'LaunchAgents', 'ai-triage-workflow.runner.plist'),
      '<plist/>',
    );

    expect((await launchd.state()).former).toBe(false);
    expect(await launchd.retireFormer()).toBe(false);
    expect(ran.some((line) => line.includes('ai-triage-workflow'))).toBe(false);
  });
});

describe('systemd --user (Linux)', () => {
  // The linger files there are, by path: the system's /var/lib/systemd/linger, as the test states it.
  const lingering = new Set<string>();
  class FilesWithLinger extends ServiceFileUtils {
    override async exists(path: string): Promise<boolean> {
      return lingering.has(path) || super.exists(path);
    }
  }
  const files = new FilesWithLinger();
  beforeEach(() => lingering.clear());
  const systemdWith = (
    processes: ProcessUtils,
    identity: ServiceIdentity = RUNNER_SERVICES.development,
  ) =>
    new SystemdServiceManager(
      processes,
      new EnvironmentUtils(),
      files,
      new SystemdUnitUtils(),
      hostOf({
        platform: 'linux',
        homeDir: home,
        user: 'bea',
        environment: withVariable('XDG_RUNTIME_DIR', '/run/user/1000'),
      }),
      identity,
    );
  const file = () => join(home, '.config', 'systemd', 'user', 'tillerly-runner.service');

  test("Given the service, when it is installed, then its unit is the user's only, systemd reads it, enables it at login and (re)starts it", async () => {
    const { processes, ran } = processesAnswering();

    await systemdWith(processes).install(unit);

    expect((await stat(file())).mode & 0o777).toBe(0o600);
    expect(ran).toEqual([
      'systemctl --user daemon-reload',
      'systemctl --user enable tillerly-runner.service',
      'systemctl --user restart tillerly-runner.service',
    ]);
  });

  test('Given the service, when it is written, then systemd reads its unit again and neither enables nor starts it', async () => {
    const { processes, ran } = processesAnswering();

    await systemdWith(processes).write(unit);

    expect((await stat(file())).mode & 0o777).toBe(0o600);
    expect(ran).toEqual(['systemctl --user daemon-reload']);
  });

  test('Given systemctl refusing — no user session —, when the service is installed, then it fails with what systemctl said', async () => {
    const { processes } = processesAnswering([
      [/daemon-reload/, { code: 1, stdout: '', stderr: 'Failed to connect to bus' }],
    ]);

    await expect(systemdWith(processes).install(unit)).rejects.toThrow(
      'systemctl --user daemon-reload failed: Failed to connect to bus',
    );
  });

  test('Given the service active, when its state is read, then it is running, with the variables of its unit and whether lingering is on', async () => {
    const { processes } = processesAnswering([
      [/is-active/, { code: 0, stdout: 'active\n', stderr: '' }],
    ]);
    const systemd = systemdWith(processes);
    await systemd.install(unit);

    expect(await systemd.state()).toMatchObject({
      installed: true,
      running: true,
      file: file(),
      logs: 'journalctl --user -u tillerly-runner.service',
      environment: unit.environment,
      lingering: false,
    });
  });

  test('Given the service, when it is stopped, started and restarted, then it is disabled and stopped, enabled and started, enabled and restarted; its state says whether it is enabled', async () => {
    const { processes, ran } = processesAnswering([
      [/is-enabled/, { code: 1, stdout: 'disabled\n', stderr: '' }],
    ]);
    const systemd = systemdWith(processes);

    await systemd.stop();
    await systemd.start();
    await systemd.restart();

    expect(ran).toEqual([
      'systemctl --user disable --now tillerly-runner.service',
      'systemctl --user enable --now tillerly-runner.service',
      'systemctl --user enable tillerly-runner.service',
      'systemctl --user restart tillerly-runner.service',
    ]);
    expect((await systemd.state()).enabled).toBe(false);
  });

  test('Given lingering on for the user, when the state is read, then it says so: systemd runs the service with nobody logged in', async () => {
    const { processes } = processesAnswering();
    lingering.add('/var/lib/systemd/linger/bea');

    expect((await systemdWith(processes).state()).lingering).toBe(true);
  });

  test('Given a terminal holding a secret, when systemctl is run, then it is given its bus and its user, and none of the secret', async () => {
    const { processes, environments } = processesAnswering();

    await systemdWith(processes).install(unit);

    expect(environments[0]).toMatchObject({
      XDG_RUNTIME_DIR: '/run/user/1000',
      HOME: '/Users/bea',
    });
    expect(environments.every((env) => env?.GITHUB_TOKEN === undefined)).toBe(true);
  });

  test('Given the service, when it is uninstalled, then it is disabled and stopped, its unit removed and systemd told', async () => {
    const { processes, ran } = processesAnswering();
    const systemd = systemdWith(processes);
    await systemd.install(unit);
    ran.length = 0;

    expect(await systemd.uninstall()).toBe(true);
    expect(ran).toEqual([
      'systemctl --user disable --now tillerly-runner.service',
      'systemctl --user daemon-reload',
    ]);
  });

  test("Given a unit of the Runner's former name (D124), when the state is read, then it says so; once retired, it is disabled and stopped, its unit removed and systemd told", async () => {
    const { processes, ran } = processesAnswering();
    const systemd = systemdWith(processes);
    await files.write(
      join(home, '.config', 'systemd', 'user', 'ai-triage-runner.service'),
      '[Unit]',
    );

    expect((await systemd.state()).former).toBe(true);
    ran.length = 0;
    expect(await systemd.retireFormer()).toBe(true);
    expect(ran).toEqual([
      'systemctl --user disable --now ai-triage-runner.service',
      'systemctl --user daemon-reload',
    ]);
    expect((await systemd.state()).former).toBe(false);
  });

  test("Given the application's API's service, when it is installed and read, then it is its own unit, journal and description", async () => {
    const { processes, ran } = processesAnswering();
    const systemd = systemdWith(processes, API_SERVICE);

    await systemd.install(unit);
    const state = await systemd.state();

    expect(ran.slice(0, 3)).toEqual([
      'systemctl --user daemon-reload',
      'systemctl --user enable tillerly-desktop-api.service',
      'systemctl --user restart tillerly-desktop-api.service',
    ]);
    expect(state.logs).toBe('journalctl --user -u tillerly-desktop-api.service');
    expect(await readFile(state.file, 'utf8')).toContain('Description=Tillerly API');
    expect(await systemd.retireFormer()).toBe(false);
  });
});
