import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { StartFailure } from '../../src/bridge/bridge.types';
import type { ApiServiceReport } from '../../src/service/api/api-service.types';
import { AppSettingsService } from '../../src/app/app-settings.service';
import { FileLocalSecret } from '../../src/app/local-api/file-local-secret.adapter';
import { LocalApiService } from '../../src/app/local-api/local-api.service';
import type { LocalApiFacts, ShownStartFacts } from '../../src/app/local-api/local-api.interface';
import type { LocalApiStep } from '../../src/app/local-api/local-api.types';
import { LocalSecretStore } from '../../src/app/local-api/local-secret.port';
import { LocalSignInService } from '../../src/app/local-api/local-sign-in.service';
import { LOCAL_API_READ_EVERY_MS } from '../../src/app/local-api/local-api.constants';
import { LocalApiRulesUtils } from '../../src/app/local-api/utils/local-api-rules.utils';
import { LocalSecretChoiceUtils } from '../../src/app/local-api/utils/local-secret-choice.utils';
import type { AppOptions } from '../../src/app/runner-app.types';
import { SignInTokenService } from '../../src/app/sign-in/sign-in-token.service';
import { DesktopInMemory, KeychainInMemory, NetworkInMemory, ServicesInMemory } from './app-fakes';

// This machine's API (D184, D185), as Tillerly Desktop starts on it: its service reported, installed,
// restarted (D200), used once it answers on the loopback, its failed start told
// and tried again; the person signed in with the local secret, read from a keychain of the test's
// own — never the person's.

const VERSION = '0.5.1';
const API_URL = 'http://127.0.0.1:53111';
const LOCAL_SECRET = 'the-local-secret-of-this-machine';
const TOKEN = 'desktop-sign-in-token-of-bea';
const REFUSED_LINE = "This machine's API did not sign you in: it answered 401 LOCAL_SECRET_REFUSED";
const READ_MS = 4_000;

let dataDir: string;
let services: ServicesInMemory;
let network: NetworkInMemory;
let desktop: DesktopInMemory;
let tokens: SignInTokenService;
let running: LocalApiService[];

// What the test's own keychain holds: the local secret, or none.
class SecretInMemory extends LocalSecretStore {
  constructor(private readonly secret: string | null) {
    super();
  }

  read(): string | null {
    return this.secret;
  }
}

const optionsOf = (url: string | null, packaged: boolean): AppOptions => ({
  url,
  login: false,
  packaged,
  node: '/usr/bin/node',
  bundleDir: '/opt/tillerly/bundle',
  testRunner: null,
  updateFeed: null,
  repairAfterMs: null,
  translated: false,
  dashboardServer: null,
  link: null,
});

const apiReportOf = (
  running: boolean,
  version: string | null,
  failure: StartFailure | null = null,
  url: string | null = API_URL,
): ApiServiceReport => ({
  installed: running,
  enabled: running,
  running,
  logs: '/Users/bea/Library/Logs/Tillerly/api.log',
  url,
  version,
  failure,
  waiting: null,
});

// A service running whose start waits for the system's keychain, locked.
const waitingReportOf = (): ApiServiceReport => ({
  installed: true,
  enabled: true,
  running: true,
  logs: '/home/bea/.local/state/tillerly/api.log',
  url: API_URL,
  version: VERSION,
  failure: null,
  waiting: { for: 'keychain', firstLine: 'Secret Service: unlock prompt was dismissed' },
});

const healthy = (): Response => new Response('{"status":"ok"}', { status: 200 });

const configOf = (): RunnerConfig => ({ dataDir, version: VERSION }) as RunnerConfig;

const settingsOf = (options: AppOptions): AppSettingsService => {
  const settings = new AppSettingsService(
    new JsonFileService(),
    options,
    configOf(),
    join(dataDir, 'release.json'),
  );
  settings.onModuleInit();
  return settings;
};

const startsOf = (options: AppOptions, settings: AppSettingsService): LocalApiService => {
  const service = new LocalApiService(
    services,
    network,
    settings,
    desktop,
    new LocalApiRulesUtils(),
    new ErrorUtils(),
    new PathContainmentUtils(),
    new OptionalUtils(),
    options,
    configOf(),
    new CoalesceUtils(),
  );
  running.push(service);
  return service;
};

// This machine's API's URL kept by its service in the data folder: an application not installed
// starts on it (the end-to-end tests' local stack).
const keepEndpoint = async (): Promise<void> => {
  await mkdir(join(dataDir, 'api'), { recursive: true });
  await writeFile(join(dataDir, 'api', 'endpoint.json'), JSON.stringify({ url: API_URL }));
};

// The phases a start went through, each once in a row, from now on.
const phasesOf = (starts: LocalApiService): string[] => {
  const phases: string[] = [];
  starts.state.subscribe((start) => {
    if (phases.at(-1) !== start.phase) {
      phases.push(start.phase);
    }
  });
  return phases;
};

const apiCommands = (): string[][] => services.ran.filter((command) => command[0] === 'api');

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl3-local-api-'));
  services = new ServicesInMemory();
  network = new NetworkInMemory();
  desktop = new DesktopInMemory();
  tokens = new SignInTokenService(new KeychainInMemory(), new JsonFileService(), configOf());
  await tokens.onModuleInit();
  running = [];
});

afterEach(async () => {
  running.forEach((service) => service.onApplicationShutdown());
  await rm(dataDir, { recursive: true, force: true });
});

describe('what a read of this machine’s API leads to', () => {
  const rules = new LocalApiRulesUtils();
  const factsOf = (
    packaged: boolean,
    report: ApiServiceReport | null,
    answers: boolean,
    taken: readonly LocalApiStep[] = [],
    refused = false,
  ): LocalApiFacts => ({
    packaged,
    version: VERSION,
    report,
    url: rules.urlOf(report),
    answers,
    taken: new Set(taken),
    refused,
    retrying: false,
  });

  test.each<[string, LocalApiFacts, LocalApiStep]>([
    ['nothing read yet', factsOf(true, null, false), 'wait'],
    [
      'an install its service refused',
      factsOf(true, apiReportOf(false, null), false, ['install'], true),
      'failed',
    ],
    [
      'a step refused, and the API answering all the same',
      factsOf(true, apiReportOf(true, VERSION), true, ['install'], true),
      'ready',
    ],
    [
      'a failed start, its service ended, though something answers at its URL',
      factsOf(
        true,
        apiReportOf(false, VERSION, { kind: 'api', firstLine: 'x', backup: null }),
        true,
      ),
      'failed',
    ],
    [
      'a failure named while its service runs: its next start, not over yet',
      factsOf(
        true,
        apiReportOf(true, VERSION, { kind: 'api', firstLine: 'x', backup: null }),
        true,
      ),
      'wait',
    ],
    [
      'installed, its service not installed',
      factsOf(true, apiReportOf(false, null), false),
      'install',
    ],
    [
      'installed, its service installed once already at this start',
      factsOf(true, apiReportOf(false, null), false, ['install']),
      'wait',
    ],
    [
      'installed, the API started by the version before',
      factsOf(true, apiReportOf(true, '0.5.0'), true),
      'restart',
    ],
    [
      'installed, the API started by a service before L3, which wrote no version',
      factsOf(true, apiReportOf(true, null), true),
      'restart',
    ],
    [
      'installed, restarted once already',
      factsOf(true, apiReportOf(true, '0.5.0'), true, ['restart']),
      'ready',
    ],
    [
      'not installed: its service never installed',
      factsOf(false, apiReportOf(false, null), false),
      'wait',
    ],
    [
      'not installed, another version: never restarted',
      factsOf(false, apiReportOf(true, '0.4.0'), true),
      'ready',
    ],
    ['the API answering on the loopback', factsOf(true, apiReportOf(true, VERSION), true), 'ready'],
    ['the API not answering yet', factsOf(true, apiReportOf(true, VERSION), false), 'wait'],
    [
      'a start waiting for the system’s keychain, locked',
      factsOf(true, waitingReportOf(), false),
      'keychain',
    ],
    [
      'a URL off the loopback',
      factsOf(true, apiReportOf(true, VERSION, null, 'http://tillerly.acme.example:53111'), true),
      'wait',
    ],
  ])('Given %s, when it is read, then the step is %s', (_case, facts, step) => {
    expect(rules.stepOf(facts)).toBe(step);
  });

  test('Given each URL a service could write, when it is taken, then only http on 127.0.0.1 with a port is', () => {
    const urls = [
      API_URL,
      'https://127.0.0.1:53111',
      'http://localhost:53111',
      'http://127.0.0.1.acme.example:53111',
      'http://127.0.0.1:53111/elsewhere',
      'http://127.0.0.1',
    ];

    expect(urls.map((url) => rules.urlOf(apiReportOf(true, VERSION, null, url)))).toEqual([
      API_URL,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  test.each<[string, ShownStartFacts, string, string | null]>([
    [
      'this machine, not signed in yet',
      { thisMachine: true, signIn: { phase: 'waiting', refusal: null } },
      'starting',
      null,
    ],
    [
      'this machine, signing in',
      { thisMachine: true, signIn: { phase: 'signing_in', refusal: null } },
      'starting',
      null,
    ],
    [
      'this machine, signed in',
      { thisMachine: true, signIn: { phase: 'signed_in', refusal: null } },
      'ready',
      null,
    ],
    [
      'this machine, the sign-in refused',
      { thisMachine: true, signIn: { phase: 'refused', refusal: REFUSED_LINE } },
      'sign_in_refused',
      REFUSED_LINE,
    ],
    [
      'another control plane, a refusal left over',
      { thisMachine: false, signIn: { phase: 'refused', refusal: REFUSED_LINE } },
      'ready',
      null,
    ],
  ])(
    'Given its API ready and %s, when the window is told the start, then it is %s, with its refusal — the window never draws the sign-in page on this machine',
    (_case, facts, phase, refusal) => {
      expect(rules.shownOf({ phase: 'ready', failure: null, version: VERSION }, facts)).toEqual({
        phase,
        failure: null,
        refusal,
        version: VERSION,
      });
    },
  );

  test('Given a start not ready, when the window is told it, then it is told as it is, whatever the sign-in', () => {
    expect(
      rules.shownOf(
        { phase: 'failed', failure: null, version: VERSION },
        { thisMachine: true, signIn: { phase: 'refused', refusal: REFUSED_LINE } },
      ).phase,
    ).toBe('failed');
  });

  test('Given the sign-in’s machine, when a move it has not is asked, then it is refused: signed in only from signing in or a token kept, Try again only once refused', () => {
    expect(() => rules.assertSignInMove('waiting', 'refused')).toThrow();
    expect(() => rules.assertSignInMove('signed_in', 'refused')).toThrow();
    expect(() => rules.assertSignInMove('refused', 'signed_in')).toThrow();
    expect(() => rules.assertSignInMove('refused', 'signing_in')).not.toThrow();
    expect(() => rules.assertSignInMove('waiting', 'signed_in')).not.toThrow();
  });

  test('Given a failed start, when a read says it starts again, then it is starting; it fails again: failed. Nothing but Try again leaves a failed start for another phase', () => {
    expect(rules.nextOf('failed', 'wait')).toBe('starting');
    expect(rules.nextOf('failed', 'ready')).toBe('starting');
    expect(rules.nextOf('failed', 'install')).toBe('starting');
    expect(rules.nextOf('failed', 'failed')).toBe('failed');
    expect(rules.nextOf('reading', 'install')).toBe('installing');
    expect(rules.nextOf('starting', 'ready')).toBe('ready');
  });

  test('Given a start that waits for the system’s keychain, when the keychain is unlocked, then it starts and goes ready; a failed start never moves to the wait', () => {
    expect(rules.nextOf('starting', 'keychain')).toBe('waiting_keychain');
    expect(rules.nextOf('reading', 'keychain')).toBe('waiting_keychain');
    expect(rules.nextOf('waiting_keychain', 'keychain')).toBe('waiting_keychain');
    expect(rules.nextOf('waiting_keychain', 'wait')).toBe('starting');
    expect(rules.nextOf('waiting_keychain', 'ready')).toBe('ready');
    expect(rules.nextOf('failed', 'keychain')).toBe('starting');
  });
});

describe('the control plane at the start', () => {
  test('Given --url, then it is the control plane at once, never this machine', () => {
    const settings = settingsOf(optionsOf('https://tillerly.acme.example', true));

    expect(settings.thisMachine()).toBe(false);
    expect(settings.controlPlane.value).toBe('https://tillerly.acme.example');
  });

  test('Given the application installed and a release’s control plane, then it is this machine, the release’s kept for the phase 2, and no control plane until the API answers', async () => {
    await writeFile(
      join(dataDir, 'release.json'),
      '{"controlPlane":"https://tillerly.acme.example"}',
    );

    const settings = settingsOf(optionsOf(null, true));

    expect(settings.thisMachine()).toBe(true);
    expect(settings.controlPlane.value).toBeNull();
  });

  test('Given the application not installed, then this machine only when its API kept its URL in the data folder; else the release’s, then app.json', async () => {
    await mkdir(join(dataDir, 'runner'), { recursive: true });
    await writeFile(
      join(dataDir, 'runner', 'app.json'),
      '{"controlPlane":"https://saved.acme.example"}',
    );
    expect(settingsOf(optionsOf(null, false)).controlPlane.value).toBe(
      'https://saved.acme.example',
    );

    await writeFile(
      join(dataDir, 'release.json'),
      '{"controlPlane":"https://tillerly.acme.example"}',
    );
    expect(settingsOf(optionsOf(null, false)).controlPlane.value).toBe(
      'https://tillerly.acme.example',
    );

    await keepEndpoint();
    expect(settingsOf(optionsOf(null, false)).thisMachine()).toBe(true);
  });

  test('Given this machine, when its API answers and later a start names another control plane, then the API’s URL is used, then the one named — this machine’s answering never takes it back', () => {
    const settings = settingsOf(optionsOf(null, true));

    settings.reached(API_URL);
    expect(settings.controlPlane.value).toBe(API_URL);
    settings.use('https://other.acme.example');
    settings.reached(API_URL);

    expect(settings.controlPlane.value).toBe('https://other.acme.example');
  });
});

describe('this machine’s API at the application’s start', () => {
  test('Given --url, when the application starts, then its start is ready at once and the API’s service is never asked', () => {
    const options = optionsOf('https://tillerly.acme.example', true);
    const starts = startsOf(options, settingsOf(options));

    starts.onApplicationBootstrap();

    expect(starts.state.value).toEqual({ phase: 'ready', failure: null, version: VERSION });
    expect(apiCommands()).toEqual([]);
  });

  test('Given the application installed and its API’s service not installed, when it starts, then it installs it — installing —, then, the API answering, it is ready on its URL', async () => {
    const options = optionsOf(null, true);
    const settings = settingsOf(options);
    const starts = startsOf(options, settings);
    services.apiService = apiReportOf(false, null, null, null);
    const phases = phasesOf(starts);

    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('installing'));
    expect(apiCommands()).toEqual([['api', 'install']]);
    services.apiService = apiReportOf(true, VERSION);
    network.answering(healthy).answering(healthy).answering(healthy);

    await vi.waitFor(() => expect(starts.state.value.phase).toBe('ready'), READ_MS);
    expect(settings.controlPlane.value).toBe(API_URL);
    expect(network.sent[0]).toMatchObject({
      method: 'GET',
      url: `${API_URL}/api/health`,
      headers: { 'tillerly-client': `desktop/${VERSION}` },
    });
    expect(phases).toEqual(['reading', 'installing', 'ready']);
  });

  test('Given the application installed after an update, when its API runs the version before, then its service is restarted, once', async () => {
    const options = optionsOf(null, true);
    const starts = startsOf(options, settingsOf(options));
    services.apiService = apiReportOf(true, '0.5.0');
    network.answering(healthy).answering(healthy).answering(healthy);

    starts.onApplicationBootstrap();

    await vi.waitFor(() => expect(starts.state.value.phase).toBe('ready'), READ_MS);
    expect(apiCommands()).toEqual([['api', 'restart']]);
  });

  test('Given a start that failed, when it is read, then the start says what failed and its copy, nothing is sent to the API, and Show the copy shows the copy under the backups', async () => {
    await keepEndpoint();
    const options = optionsOf(null, false);
    const starts = startsOf(options, settingsOf(options));
    const failure: StartFailure = {
      kind: 'migration',
      firstLine: 'Migration 20261205000000_more failed: ERROR: column "x" does not exist',
      backup: join(dataDir, 'backups', '2026-12-05-1012'),
    };
    services.apiService = apiReportOf(false, VERSION, failure);

    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'));
    await starts.showCopy();

    expect(starts.state.value).toEqual({ phase: 'failed', failure, version: VERSION });
    expect(network.sent).toEqual([]);
    expect(desktop.itemsShown).toEqual([failure.backup]);
  });

  test('Given a failed start naming a copy outside the backups, when Show the copy is asked, then it is refused and nothing is shown', async () => {
    await keepEndpoint();
    const options = optionsOf(null, false);
    const starts = startsOf(options, settingsOf(options));
    services.apiService = apiReportOf(false, VERSION, {
      kind: 'migration',
      firstLine: 'x',
      backup: '/Users/bea/.ssh',
    });

    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'));

    await expect(starts.showCopy()).rejects.toThrow();
    expect(desktop.itemsShown).toEqual([]);
  });

  test('Given a failed start, when Try again is asked, then the service is started again — it puts the copy back and migrates —, the start is starting, and once the API answers it is ready', async () => {
    await keepEndpoint();
    const options = optionsOf(null, false);
    const starts = startsOf(options, settingsOf(options));
    services.apiService = apiReportOf(false, VERSION, {
      kind: 'migration',
      firstLine: 'x',
      backup: null,
    });
    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'));
    services.apiService = apiReportOf(true, VERSION);
    network.answering(healthy).answering(healthy);
    const phases = phasesOf(starts);

    await starts.tryAgain();
    expect(apiCommands()).toEqual([['api', 'start']]);
    // Starting while the service starts again, then read at once: ready.
    expect(phases).toEqual(['failed', 'starting', 'ready']);

    await vi.waitFor(() => expect(starts.state.value.phase).toBe('ready'), READ_MS);
  });

  test('Given a failed start tried again, when its service runs with the failure before still named, then the start is starting and says nothing failed until it is over: ready, or failed with the new failure', async () => {
    await keepEndpoint();
    const options = optionsOf(null, false);
    const starts = startsOf(options, settingsOf(options));
    const before: StartFailure = { kind: 'migration', firstLine: 'the one before', backup: null };
    services.apiService = apiReportOf(false, VERSION, before);
    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'));

    services.apiService = apiReportOf(true, VERSION, before);
    await starts.tryAgain();
    expect(starts.state.value).toEqual({ phase: 'starting', failure: null, version: VERSION });
    expect(network.sent).toEqual([]);

    const after: StartFailure = { kind: 'api', firstLine: 'the new one', backup: null };
    services.apiService = apiReportOf(false, VERSION, after);
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'), READ_MS);
    expect(starts.state.value.failure).toEqual(after);
  });

  test('Given Try again whose command takes its time, when the start is read meanwhile, then it says starting, never the failure it was asked of', async () => {
    await keepEndpoint();
    const options = optionsOf(null, false);
    const starts = startsOf(options, settingsOf(options));
    const before: StartFailure = { kind: 'migration', firstLine: 'the one before', backup: null };
    services.apiService = apiReportOf(false, VERSION, before);
    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'));
    let done = (): void => undefined;
    vi.spyOn(services, 'api').mockReturnValue(
      new Promise((resolve) => (done = () => resolve({ ok: true, said: 'Started.' }))),
    );
    const read = vi.spyOn(services, 'apiReport');
    const phases = phasesOf(starts);

    const trying = starts.tryAgain();
    // The read the failed phase had set for later, while the command is still on its way.
    await vi.waitFor(() => expect(read).toHaveBeenCalled(), 2 * LOCAL_API_READ_EVERY_MS.failed);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(starts.state.value).toEqual({ phase: 'starting', failure: null, version: VERSION });
    services.apiService = apiReportOf(true, VERSION);
    network.answering(healthy).answering(healthy);
    done();
    await trying;

    expect(phases).toEqual(['failed', 'starting', 'ready']);
  }, 15_000);

  test('Given an install its system refuses, when the application starts, then the start fails with what the system said, rather than starting for ever; Try again installs it again, and the API answering, it is ready', async () => {
    const options = optionsOf(null, true);
    const starts = startsOf(options, settingsOf(options));
    services.apiService = apiReportOf(false, null, null, null);
    services.refused.set('install', 'Bootstrap failed: 5: Input/output error\nTry re-running');

    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'), READ_MS);

    expect(starts.state.value.failure).toEqual({
      kind: 'api',
      firstLine: 'Bootstrap failed: 5: Input/output error',
      backup: null,
    });
    expect(apiCommands()).toEqual([['api', 'install']]);

    services.refused.clear();
    await starts.tryAgain();
    expect(apiCommands()).toEqual([
      ['api', 'install'],
      ['api', 'install'],
    ]);
    expect(starts.state.value).toMatchObject({ phase: 'starting', failure: null });
    services.apiService = apiReportOf(true, VERSION);
    network.answering(healthy).answering(healthy);
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('ready'), READ_MS);
  });

  test('Given a restart its system refuses while the API before answers, when the application starts, then it is ready on it and the refusal is over: nothing failed', async () => {
    const options = optionsOf(null, true);
    const starts = startsOf(options, settingsOf(options));
    services.apiService = apiReportOf(true, '0.5.0');
    services.refused.set('restart', 'Operation not permitted');
    network.answering(healthy).answering(healthy);

    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('ready'), READ_MS);
    expect(starts.state.value.failure).toBeNull();
  });

  test('Given a failed start whose Try again is refused, when Try again is asked once more, then the service is asked to start again', async () => {
    await keepEndpoint();
    const options = optionsOf(null, false);
    const starts = startsOf(options, settingsOf(options));
    services.apiService = apiReportOf(false, VERSION, {
      kind: 'migration',
      firstLine: 'x',
      backup: null,
    });
    services.refused.set('start', 'Not now');
    starts.onApplicationBootstrap();
    await vi.waitFor(() => expect(starts.state.value.phase).toBe('failed'));

    await starts.tryAgain();
    await starts.tryAgain();

    expect(apiCommands()).toEqual([
      ['api', 'start'],
      ['api', 'start'],
    ]);
  });

  test('Given a start that did not fail, when Try again or Show the copy is asked, then each is refused', async () => {
    const options = optionsOf('https://tillerly.acme.example', false);
    const starts = startsOf(options, settingsOf(options));
    starts.onApplicationBootstrap();

    await expect(starts.tryAgain()).rejects.toThrow('did not fail to start');
    await expect(starts.showCopy()).rejects.toThrow('did not fail to start');
    expect(apiCommands()).toEqual([]);
  });
});

describe('the local sign-in (D185)', () => {
  const signInOf = (
    secret: string | null,
  ): { starts: LocalApiService; signIn: LocalSignInService; settings: AppSettingsService } => {
    const options = optionsOf(null, true);
    const settings = settingsOf(options);
    const starts = startsOf(options, settings);
    const signIn = new LocalSignInService(
      starts,
      tokens,
      settings,
      new SecretInMemory(secret),
      network,
      desktop,
      new LocalApiRulesUtils(),
      new JsonUtils(),
      new ErrorUtils(),
      configOf(),
    );
    return { starts, signIn, settings };
  };

  const signedIn = (): Response =>
    new Response(null, { status: 204, headers: { 'tillerly-sign-in-token': TOKEN } });

  test('Given this machine’s API ready and no sign-in, then the main process presents the local secret, keeps the token it is answered, and loads the dashboard again — the secret in the body only', async () => {
    const { starts, signIn, settings } = signInOf(LOCAL_SECRET);
    settings.reached(API_URL);
    network.answering(signedIn);
    signIn.onApplicationBootstrap();

    starts.state.next({ phase: 'ready', failure: null, version: VERSION });
    // The window waits while the main process signs the person in.
    expect(signIn.shown.value.phase).toBe('starting');

    await vi.waitFor(() => expect(tokens.token()).toBe(TOKEN));
    await vi.waitFor(() => expect(signIn.shown.value.phase).toBe('ready'));
    expect(network.sent).toEqual([
      {
        method: 'POST',
        url: `${API_URL}/api/sign-ins/local`,
        headers: expect.objectContaining({
          'content-type': 'application/json',
          'tillerly-client': `desktop/${VERSION}`,
          'tillerly-device-name': expect.any(String),
        }),
        body: JSON.stringify({ secret: LOCAL_SECRET }),
      },
    ]);
    expect(network.sent[0]?.url).not.toContain(LOCAL_SECRET);
    expect(desktop.reloads).toEqual(['/']);
    signIn.onApplicationShutdown();
  });

  test('Given a sign-in refused, then the window is told so with its first line — the status and the API’s code —, nothing is kept and it is not asked again by itself; Try again asks it again, and signed in, the window is ready', async () => {
    const { starts, signIn, settings } = signInOf(LOCAL_SECRET);
    settings.reached(API_URL);
    network.answering(
      () => new Response('{"code":"LOCAL_SECRET_REFUSED","message":"x"}', { status: 401 }),
    );
    signIn.onApplicationBootstrap();
    starts.state.next({ phase: 'ready', failure: null, version: VERSION });
    await vi.waitFor(() => expect(signIn.shown.value.phase).toBe('sign_in_refused'));

    starts.state.next({ phase: 'ready', failure: null, version: VERSION });
    await new Promise((resolve) => setImmediate(resolve));
    expect(network.sent).toHaveLength(1);
    expect(tokens.token()).toBeNull();
    expect(signIn.shown.value).toEqual({
      phase: 'sign_in_refused',
      failure: null,
      refusal: "This machine's API did not sign you in: it answered 401 LOCAL_SECRET_REFUSED",
      version: VERSION,
    });
    expect(signIn.shown.value.refusal).not.toContain(LOCAL_SECRET);

    network.answering(signedIn);
    await signIn.tryAgain();
    expect(network.sent).toHaveLength(2);
    expect(tokens.token()).toBe(TOKEN);
    expect(signIn.shown.value.phase).toBe('ready');
    expect(desktop.reloads).toEqual(['/']);
    signIn.onApplicationShutdown();
  });

  test('Given a sign-in refused, when a later start names another control plane and Try again is asked, then the local secret is never sent there', async () => {
    const { starts, signIn, settings } = signInOf(LOCAL_SECRET);
    settings.reached(API_URL);
    network.answering(() => new Response('{"code":"LOCAL_SECRET_REFUSED"}', { status: 401 }));
    signIn.onApplicationBootstrap();
    starts.state.next({ phase: 'ready', failure: null, version: VERSION });
    await vi.waitFor(() => expect(signIn.shown.value.phase).toBe('sign_in_refused'));

    settings.use('https://tillerly.acme.example');
    await signIn.tryAgain();

    expect(network.sent).toHaveLength(1);
    expect(signIn.state.value.refusal).toContain('127.0.0.1');
    signIn.onApplicationShutdown();
  });

  test('Given a token forgotten once signed in (a 401, a sign-out), then the sign-in is asked again by itself; a token kept by an earlier start is signed in already', async () => {
    const { starts, signIn, settings } = signInOf(LOCAL_SECRET);
    settings.reached(API_URL);
    await tokens.keep({ token: TOKEN, controlPlane: API_URL });
    signIn.onApplicationBootstrap();
    starts.state.next({ phase: 'ready', failure: null, version: VERSION });
    expect(signIn.state.value.phase).toBe('signed_in');
    expect(network.sent).toEqual([]);

    network.answering(signedIn);
    await tokens.forget();
    await vi.waitFor(() => expect(network.sent).toHaveLength(1));
    await vi.waitFor(() => expect(desktop.reloads).toEqual(['/']));
    expect(signIn.state.value.phase).toBe('signed_in');
    signIn.onApplicationShutdown();
  });

  test('Given no local secret in the keychain, then nothing is sent and the window says the sign-in was refused, naming the keychain; a start not ready asks nothing', async () => {
    const { starts, signIn, settings } = signInOf(null);
    settings.reached(API_URL);
    signIn.onApplicationBootstrap();
    starts.state.next({ phase: 'starting', failure: null, version: VERSION });
    expect(signIn.state.value.phase).toBe('waiting');
    starts.state.next({ phase: 'ready', failure: null, version: VERSION });
    await vi.waitFor(() => expect(signIn.shown.value.phase).toBe('sign_in_refused'));

    expect(network.sent).toEqual([]);
    expect(tokens.token()).toBeNull();
    expect(signIn.shown.value.refusal).toContain('keychain');
    signIn.onApplicationShutdown();
  });

  test('Given a failed start shown, when Try again is asked, then the API’s service is started again, not the sign-in', async () => {
    const { starts, signIn } = signInOf(LOCAL_SECRET);
    signIn.onApplicationBootstrap();
    starts.state.next({
      phase: 'failed',
      failure: { kind: 'api', firstLine: 'x', backup: null },
      version: VERSION,
    });
    services.apiService = apiReportOf(false, VERSION, {
      kind: 'api',
      firstLine: 'x',
      backup: null,
    });

    await signIn.tryAgain();

    expect(apiCommands()).toEqual([['api', 'start']]);
    expect(network.sent).toEqual([]);
    signIn.onApplicationShutdown();
  });
});

describe('where the local secret is read', () => {
  test.each<[string, boolean, string | null, 'system' | 'test_file']>([
    ['not installed, the test keychain named', false, '/tmp/k.json', 'test_file'],
    ['installed, the test keychain named', true, '/tmp/k.json', 'system'],
    ['not installed, none named', false, null, 'system'],
    ['installed, none named', true, null, 'system'],
  ])('Given %s, then it is read from %s', (_case, packaged, testKeychain, kind) => {
    expect(new LocalSecretChoiceUtils().kindOf({ packaged, testKeychain })).toBe(kind);
  });

  test('Given the test keychain the API wrote, when the local secret is read, then it is its local-secret item; no file, none', async () => {
    const path = join(dataDir, 'keychain.json');
    expect(new FileLocalSecret(path).read()).toBeNull();

    await writeFile(path, JSON.stringify({ 'token-key': 'k', 'local-secret': LOCAL_SECRET }));

    expect(new FileLocalSecret(path).read()).toBe(LOCAL_SECRET);
    expect(await readdir(dataDir)).toContain('keychain.json');
  });
});
