import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { AppPairingService } from '../../src/app/app-pairing.service';
import { AppSettingsService } from '../../src/app/app-settings.service';
import type { LocalApiService } from '../../src/app/local-api/local-api.service';
import type { LocalApiStart } from '../../src/app/local-api/local-api.interface';
import { AppReadinessService } from '../../src/app/readiness/app-readiness.service';
import { AppRepairService } from '../../src/app/readiness/app-repair.service';
import { REPAIR_AFTER_MS } from '../../src/app/readiness/readiness.constants';
import type { Readiness } from '../../src/app/readiness/readiness.types';
import { ReadinessRulesUtils } from '../../src/app/readiness/utils/readiness-rules.utils';
import { RunnerCommandsService } from '../../src/app/runner-commands.service';
import type { AppOptions } from '../../src/app/runner-app.types';
import { ServiceReportService } from '../../src/app/service-report.service';
import { SignInTokenService } from '../../src/app/sign-in/sign-in-token.service';
import { RunnerCommandUtils } from '../../src/app/utils/runner-command.utils';
import { KeychainInMemory, ServicesInMemory, SocketInMemory } from './app-fakes';
import { CONTROL_PLANE, reportOf, statusOf } from './app-fixtures';

// This machine repaired once, then said to have failed (D205): the minutes a silent Runner is counted
// for, what is not its failure, and what each repair runs — over the services of the user, the socket
// and this machine's API's start kept in memory, the pairing recorded.
const TOKEN = 'desktop-sign-in-token-of-bea';
const START: LocalApiStart = { phase: 'ready', failure: null, version: '0.1.0' };

let dataDir: string;
let socket: SocketInMemory;
let services: ServicesInMemory;
let reports: ServiceReportService;
let commands: RunnerCommandsService;
let tokens: SignInTokenService;
let start: BehaviorSubject<LocalApiStart>;
let settings: AppSettingsService;
let readiness: AppReadinessService;
let repair: AppRepairService;
// What the repair asked of the pairing, in order.
let paired: string[];
let phases: Readiness[];

const optionsOf = (url: string | null): AppOptions => ({
  url,
  login: false,
  packaged: true,
  node: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
  bundleDir: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle',
  testRunner: null,
  updateFeed: null,
  repairAfterMs: null,
  dashboardServer: null,
  link: null,
});

// The application on its own API — no --url —, signed in, its API ready at CONTROL_PLANE.
const started = async (url: string | null = null): Promise<void> => {
  const config = { dataDir, version: '0.1.0' } as RunnerConfig;
  const options = optionsOf(url);
  socket = new SocketInMemory();
  services = new ServicesInMemory();
  reports = new ServiceReportService(services, socket, new ErrorUtils(), new CoalesceUtils());
  commands = new RunnerCommandsService(services, reports, new RunnerCommandUtils());
  settings = new AppSettingsService(
    new JsonFileService(),
    options,
    config,
    join(dataDir, 'release.json'),
  );
  settings.onModuleInit();
  settings.reached(CONTROL_PLANE);
  tokens = new SignInTokenService(
    new KeychainInMemory(),
    new JsonFileService(),
    new OptionalUtils(),
    config,
  );
  await tokens.onModuleInit();
  await tokens.keep(TOKEN);
  start = new BehaviorSubject(START);
  paired = [];
  const pairing = {
    tryAgain: () => Promise.resolve(void paired.push('tryAgain')),
    anew: () => Promise.resolve(void paired.push('anew')),
  } as unknown as AppPairingService;
  const rules = new ReadinessRulesUtils();
  readiness = new AppReadinessService(
    socket,
    commands,
    tokens,
    { state: start } as unknown as LocalApiService,
    settings,
    rules,
    options,
  );
  repair = new AppRepairService(
    readiness,
    reports,
    settings,
    commands,
    pairing,
    rules,
    new ErrorUtils(),
  );
  phases = [];
  readiness.phase.subscribe((phase) => phases.push(phase));
  readiness.onApplicationBootstrap();
  repair.onApplicationBootstrap();
};

const minutes = (count: number): Promise<unknown> =>
  vi.advanceTimersByTimeAsync(count * REPAIR_AFTER_MS);

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-readiness-'));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(async () => {
  readiness.onApplicationShutdown();
  repair.onApplicationShutdown();
  vi.useRealTimers();
  await rm(dataDir, { recursive: true, force: true });
});

describe('a Runner that stays silent', () => {
  test('Given a Runner that never answers, when two minutes pass, then its service is written again and started once after the first, and the failure is said after the second; nothing more is tried', async () => {
    await started();

    await minutes(0.9);
    expect(readiness.phase.value).toBe('getting_ready');
    expect(services.ran).toEqual([]);
    await minutes(0.1);
    expect(readiness.phase.value).toBe('repairing');
    expect(services.ran).toEqual([
      ['runner', 'env'],
      ['runner', 'start'],
    ]);
    await minutes(1);
    expect(readiness.phase.value).toBe('failed');
    await minutes(10);

    expect(services.ran).toHaveLength(2);
    expect(readiness.phase.value).toBe('failed');
  });

  test('Given a Runner that answers once repaired, then the machine is ready; silent again later, it is another failure, repaired once too', async () => {
    await started();
    await minutes(1);

    socket.status.next(statusOf('online'));
    expect(readiness.phase.value).toBe('ready');
    await minutes(10);
    expect(services.ran).toHaveLength(2);

    socket.status.next(null);
    expect(readiness.phase.value).toBe('getting_ready');
    await minutes(1);

    expect(readiness.phase.value).toBe('repairing');
    expect(services.ran).toHaveLength(4);
  });

  test('Given a failure said, when Try again is asked, then the machine is repaired once more, and said failed again a minute later; asked of a machine ready, it does nothing', async () => {
    await started();
    await minutes(2);

    readiness.tryAgain();
    expect(readiness.phase.value).toBe('repairing');
    await minutes(0);
    expect(services.ran).toHaveLength(4);
    await minutes(1);
    expect(readiness.phase.value).toBe('failed');

    socket.status.next(statusOf('online'));
    readiness.tryAgain();
    expect(readiness.phase.value).toBe('ready');
  });

  test('Given a Runner that answers within the minute, then nothing is repaired', async () => {
    await started();
    await minutes(0.5);
    socket.status.next(statusOf('online'));
    await minutes(5);

    expect(services.ran).toEqual([]);
    expect(phases.at(-1)).toBe('ready');
  });

  test('Given a pairing that does not end, when its minutes pass, then it is counted: the machine is repaired, then failed', async () => {
    await started();
    services.report = reportOf(false, false, false);
    commands.busy.next('pairing');

    await minutes(1);
    expect(paired).toEqual(['tryAgain']);
    await minutes(1);

    expect(readiness.phase.value).toBe('failed');
  });
});

describe('what is not the Runner’s failure', () => {
  test.each([
    [
      'this machine’s API not ready',
      () => start.next({ phase: 'starting', failure: null, version: '0.1.0' }),
    ],
    ['nobody signed in', () => void tokens.forget()],
    ['the variables being saved', () => commands.busy.next('saving')],
    [
      'a Runner out of reach that runs a session, which a repair would end',
      () => socket.status.next(statusOf('offline', [['ACME-143']])),
    ],
  ])(
    'Given %s, when minutes pass, then nothing is repaired nor said failed',
    async (_case, hold) => {
      await started();
      hold();
      await minutes(0);

      await minutes(5);

      expect(services.ran).toEqual([]);
      expect(readiness.phase.value).toBe('getting_ready');
    },
  );

  test('Given the API away for a while, when it is back, then the minute is counted from then', async () => {
    await started();
    await minutes(0.9);
    start.next({ phase: 'starting', failure: null, version: '0.1.0' });
    await minutes(3);
    start.next(START);

    await minutes(0.9);
    expect(services.ran).toEqual([]);
    await minutes(0.1);

    expect(readiness.phase.value).toBe('repairing');
  });

  test('Given a control plane given with --url, when its Runner stays stopped, then nothing is repaired: there the person runs it', async () => {
    await started('https://tillerly.acme.example');

    await minutes(5);

    expect(services.ran).toEqual([]);
    expect(readiness.phase.value).toBe('getting_ready');
  });
});

describe('what a repair does', () => {
  test.each([
    ['a machine not paired', reportOf(true, true, false), ['tryAgain'], []],
    ['its pairing forgotten', reportOf(true, true, false, true), ['tryAgain'], []],
    ['a service gone', reportOf(false, false, true), [], [['runner', 'install']]],
    [
      'a service stopped until start by an earlier version',
      reportOf(true, false, true),
      [],
      [
        ['runner', 'env'],
        ['runner', 'start'],
      ],
    ],
  ])('Given %s, then it is repaired so', async (_case, report, asked, ran) => {
    await started();
    services.report = report;

    await minutes(1);

    expect(paired).toEqual(asked);
    expect(services.ran).toEqual(ran);
  });

  test('Given a pairing with an API this machine no longer has, then it is made anew', async () => {
    await started();
    settings.reached('http://127.0.0.1:53000');

    await minutes(1);

    expect(paired).toEqual(['anew']);
    expect(services.ran).toEqual([]);
  });

  test('Given a service that cannot be written again, then it is not started, and what it said is kept', async () => {
    await started();
    services.refused.set('env', 'launchctl bootstrap failed: Input/output error');

    await minutes(1);

    expect(services.ran).toEqual([['runner', 'env']]);
    expect(commands.failure.value).toEqual({
      said: 'launchctl bootstrap failed: Input/output error',
      command: null,
    });
  });
});
