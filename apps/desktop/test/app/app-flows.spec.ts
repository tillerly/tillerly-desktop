import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig, RunnerHost } from '../../src/config/config.interface';
import { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { AppActionsService } from '../../src/app/app-actions.service';
import { AppAutoPairingService } from '../../src/app/app-auto-pairing.service';
import { AppConfirmationsService } from '../../src/app/app-confirmations.service';
import { AppIpcService } from '../../src/app/app-ipc.service';
import { AppLogsService } from '../../src/app/app-logs.service';
import { MachineLogsUtils } from '../../src/app/utils/machine-logs.utils';
import { RunnerAppService } from '../../src/app/runner-app.service';
import { DashboardLinksUtils } from '../../src/app/utils/dashboard-links.utils';
import { TrayMenuUtils } from '../../src/app/utils/tray-menu.utils';
import { AppMachineChangesService } from '../../src/app/machine/app-machine-changes.service';
import { AppMachineSettingsService } from '../../src/app/machine/app-machine-settings.service';
import { AppMachineService } from '../../src/app/machine/app-machine.service';
import { DesktopMachineUtils } from '../../src/app/machine/utils/desktop-machine.utils';
import { LinkFolderUtils } from '../../src/app/machine/utils/link-folder.utils';
import { MachineChangeUtils } from '../../src/app/machine/utils/machine-change.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { AppLoginService } from '../../src/app/app-login.service';
import { AppPairingService } from '../../src/app/app-pairing.service';
import { AppMutesService } from '../../src/app/app-mutes.service';
import { NotificationMutesUtils } from '../../src/app/utils/notification-mutes.utils';
import { AppSettingsService } from '../../src/app/app-settings.service';
import { AppUpdatesService } from '../../src/app/app-updates.service';
import { AppViewService } from '../../src/app/app-view.service';
import { ConfirmationsService } from '../../src/app/confirmations.service';
import { LoginItemsRegistry } from '../../src/app/login/login-items.registry';
import { RunnerCommandsService } from '../../src/app/runner-commands.service';
import type { AppOptions, AppPhase } from '../../src/app/runner-app.types';
import { UpdateStateUtils } from '../../src/app/utils/update-state.utils';
import { ServiceReportService } from '../../src/app/service-report.service';
import { AppViewUtils } from '../../src/app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { ConfirmationUtils } from '../../src/app/utils/confirmation.utils';
import { RunnerCommandUtils } from '../../src/app/utils/runner-command.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { AppApprovalService } from '../../src/app/approval/app-approval.service';
import { ApprovalRulesUtils } from '../../src/app/approval/utils/approval-rules.utils';
import { ControlPlaneForwarder } from '../../src/app/dashboard/control-plane-forwarder.service';
import { ForwardedHeadersUtils } from '../../src/app/dashboard/utils/forwarded-headers.utils';
import { SignInEventsUtils } from '../../src/app/dashboard/utils/sign-in-events.utils';
import { SignInTokenService } from '../../src/app/sign-in/sign-in-token.service';
import { LocalApiService } from '../../src/app/local-api/local-api.service';
import { LocalSignInService } from '../../src/app/local-api/local-sign-in.service';
import { FileLocalSecret } from '../../src/app/local-api/file-local-secret.adapter';
import { LocalApiRulesUtils } from '../../src/app/local-api/utils/local-api-rules.utils';
import { AppPauseService } from '../../src/app/pause/app-pause.service';
import { AppReadinessService } from '../../src/app/readiness/app-readiness.service';
import { ReadinessRulesUtils } from '../../src/app/readiness/utils/readiness-rules.utils';
import { PauseAnswersUtils } from '../../src/app/pause/utils/pause-answers.utils';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import {
  ASKED,
  CONTROL_PLANE,
  LAUNCHD_LOGS,
  reportOf,
  statusOf,
  SYSTEMD_LOGS,
} from './app-fixtures';
import {
  DesktopInMemory,
  KeychainInMemory,
  LoginItemsInMemory,
  NetworkInMemory,
  MutesStoreInMemory,
  PairingInMemory,
  ServicesInMemory,
  SocketInMemory,
  StreamInMemory,
  UpdaterInMemory,
} from './app-fakes';

// What the Runner app does when it is asked (D157), its parts wired as Nest wires
// them, over the services of the user, the Runner's pairing, its socket and the desktop kept in
// memory: the commands of the services it runs (D200), what it asks first, and the phases it says on
// the way.

let dataDir: string;
let socket: SocketInMemory;
let services: ServicesInMemory;
let runner: PairingInMemory;
let desktop: DesktopInMemory;
let updater: UpdaterInMemory;
let reports: ServiceReportService;
let commands: RunnerCommandsService;
let update: AppUpdatesService;
let views: AppViewService;
let pairing: AppPairingService;
let changes: AppMachineChangesService;
let machineSettings: AppMachineSettingsService;
let machines: AppMachineService;
let actions: AppActionsService;
let phases: AppPhase[];
let options: AppOptions;
let settings: AppSettingsService;
let login: AppLoginService;
let mutes: AppMutesService;
let approval: AppApprovalService;
let words: AppWordsUtils;
let tokens: SignInTokenService;
let starts: LocalApiService;
let signIn: LocalSignInService;
let network: NetworkInMemory;
let pauses: AppPauseService;
let readiness: AppReadinessService;
let forwarder: ControlPlaneForwarder;
let logs: AppLogsService;
let machineConfirmations: AppConfirmationsService;

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-app-flows-'));
  const config = {
    dataDir,
    version: '0.3.0',
    platform: process.platform,
    credentialsPath: join(dataDir, 'runner', 'credentials.json'),
  } as RunnerConfig;
  options = {
    url: CONTROL_PLANE,
    login: false,
    packaged: false,
    node: '/usr/bin/node',
    bundleDir: '/opt/tillerly/bundle',
    testRunner: null,
    updateFeed: null,
    repairAfterMs: null,
    translated: false,
    dashboardServer: null,
    link: null,
  };
  const optional = new OptionalUtils();
  words = new AppWordsUtils(new OptionalUtils());
  socket = new SocketInMemory();
  services = new ServicesInMemory();
  runner = new PairingInMemory();
  desktop = new DesktopInMemory();
  updater = new UpdaterInMemory();
  reports = new ServiceReportService(services, socket, new ErrorUtils(), new CoalesceUtils());
  commands = new RunnerCommandsService(services, reports, new RunnerCommandUtils());
  update = new AppUpdatesService(
    updater,
    new UpdateStateUtils(),
    new ErrorUtils(),
    new TextUtils(),
  );
  update.onApplicationBootstrap();
  settings = new AppSettingsService(
    new JsonFileService(),
    options,
    config,
    join(dataDir, 'release.json'),
  );
  settings.onModuleInit();
  tokens = new SignInTokenService(new KeychainInMemory(), new JsonFileService(), config);
  await tokens.onModuleInit();
  starts = new LocalApiService(
    services,
    new NetworkInMemory(),
    settings,
    desktop,
    new LocalApiRulesUtils(),
    new ErrorUtils(),
    new PathContainmentUtils(),
    optional,
    options,
    config,
    new CoalesceUtils(),
  );
  signIn = new LocalSignInService(
    starts,
    tokens,
    settings,
    new FileLocalSecret(join(dataDir, 'keychain.json')),
    new NetworkInMemory(),
    desktop,
    new LocalApiRulesUtils(),
    new JsonUtils(),
    new ErrorUtils(),
    config,
  );
  network = new NetworkInMemory();
  forwarder = new ControlPlaneForwarder(
    network,
    tokens,
    settings,
    new ForwardedHeadersUtils(new BearerUtils(), optional),
    new SignInEventsUtils(),
    config,
  );
  pauses = new AppPauseService(
    tokens,
    settings,
    socket,
    forwarder,
    commands,
    new PauseAnswersUtils(new JsonUtils()),
    words,
    new ErrorUtils(),
    new CoalesceUtils(),
  );
  approval = new AppApprovalService(
    socket,
    tokens,
    forwarder,
    desktop,
    new ApprovalRulesUtils(new JsonUtils()),
    words,
    new ErrorUtils(),
    optional,
    settings,
  );
  readiness = new AppReadinessService(
    socket,
    commands,
    tokens,
    starts,
    settings,
    new ReadinessRulesUtils(),
    options,
  );
  mutes = new AppMutesService(
    new MutesStoreInMemory(),
    new StreamInMemory(),
    new NotificationMutesUtils(optional),
    new ErrorUtils(),
  );
  logs = new AppLogsService(desktop, new MachineLogsUtils());
  views = new AppViewService(
    socket,
    reports,
    commands,
    update,
    settings,
    mutes,
    tokens,
    approval,
    pauses,
    readiness,
    logs,
    new AppViewUtils(words, optional),
    config,
  );
  const confirmations = new ConfirmationsService(
    views,
    desktop,
    new ConfirmationUtils(words, optional),
    optional,
  );
  login = new AppLoginService(
    new LoginItemsRegistry([new LoginItemsInMemory()]),
    optional,
    options,
    {},
    config,
  );
  pairing = new AppPairingService(
    settings,
    socket,
    commands,
    confirmations,
    views,
    runner,
    services,
    new RunnerCredentialsUtils(config, new JsonFileService()),
    new RunnerCommandUtils(),
    optional,
    approval,
  );
  machineSettings = new AppMachineSettingsService(runner);
  changes = new AppMachineChangesService(
    machineSettings,
    services,
    commands,
    confirmations,
    new MachineChangeUtils(),
    new LinkFolderUtils(new FileFailureUtils()),
    words,
    { homeDir: '/Users/bea' } as RunnerHost,
  );
  machines = new AppMachineService(
    views,
    machineSettings,
    new DesktopMachineUtils(optional, new MachineLogsUtils()),
    config,
  );
  machineConfirmations = new AppConfirmationsService(socket, desktop, words);
  actions = new AppActionsService(
    views,
    commands,
    confirmations,
    update,
    pairing,
    desktop,
    pauses,
    readiness,
    machineConfirmations,
    logs,
    new DashboardLinksUtils(optional),
  );
  await reports.refresh();
  phases = [];
  views.view.subscribe((view) => phases.push(view.phase));
});

afterEach(async () => {
  pauses.onApplicationShutdown();
  machines.onApplicationShutdown();
  views.onApplicationShutdown();
  await rm(dataDir, { recursive: true, force: true, maxRetries: 5 });
});

// The Runner to pair started by the app: it keeps its control plane first.
const started = (): Promise<void> => vi.waitFor(() => expect(runner.pairing).not.toBeNull());

// The API's view of the person's machine, as the pause is read from it.
const machineAnswer = (paused: boolean) => () =>
  Response.json({ runner: null, paused, controlPlaneUrl: CONTROL_PLANE });

describe('Pause, Resume and Stop now from the tray (D204)', () => {
  const signedIn = async (paused: boolean): Promise<void> => {
    network.answering(machineAnswer(paused));
    await tokens.keep({ token: 'desktop-sign-in-token-of-bea', controlPlane: CONTROL_PLANE });
    pauses.onApplicationBootstrap();
    await vi.waitFor(() => expect(pauses.paused.value).toBe(paused));
  };

  test('Given nobody signed in, when the application starts, then the API is asked nothing and the pause is not known', async () => {
    pauses.onApplicationBootstrap();
    await reports.refresh();

    expect(network.sent).toEqual([]);
    expect(views.current().pauseOffered).toEqual([]);
  });

  test('Given the person signed in, when the Runner’s service is read again and again, then the API is not asked: the sign-in is not used by a timer', async () => {
    await signedIn(false);
    const asked = network.sent.length;

    await reports.refresh();
    await reports.refresh();

    expect(network.sent).toHaveLength(asked);
  });

  test('Given the pause not read — the API was away —, when the Runner connects, then it is read', async () => {
    await tokens.keep({ token: 'desktop-sign-in-token-of-bea', controlPlane: CONTROL_PLANE });
    pauses.onApplicationBootstrap();
    await vi.waitFor(() => expect(network.sent.length).toBeGreaterThan(0));
    expect(pauses.paused.value).toBeNull();

    network.answering(machineAnswer(true));
    socket.status.next(statusOf('online'));

    await vi.waitFor(() => expect(pauses.paused.value).toBe(true));
  });

  test('Given the dashboard’s window that pauses, when its request is answered, then the tray reads the pause again', async () => {
    await signedIn(false);
    network.answering(machineAnswer(true)).answering(machineAnswer(true));

    await forwarder.forward({
      method: 'PUT',
      path: '/api/me/pause',
      headers: new Headers(),
      body: new TextEncoder().encode('{"sessions":"finish"}').buffer,
    });

    await vi.waitFor(() => expect(views.current().pauseOffered).toEqual(['resume']));
  });

  test('Given the person signed in, when Pause is chosen, then the API is sent it with the sign-in’s bearer, and the tray offers Resume once read again', async () => {
    await signedIn(false);
    expect(views.current().pauseOffered).toEqual(['pause']);
    network.answering(machineAnswer(true)).answering(machineAnswer(true));

    expect(await actions.act('pause')).toBe(true);
    await vi.waitFor(() => expect(views.current().pauseOffered).toEqual(['resume']));

    const sent = network.sent.find(({ method }) => method === 'PUT');
    expect(sent).toMatchObject({
      url: `${CONTROL_PLANE}/api/me/pause`,
      body: JSON.stringify({ sessions: 'finish' }),
    });
    expect(sent?.headers.authorization).toBe('Bearer desktop-sign-in-token-of-bea');
  });

  test('Given a session running, when Stop now is asked, then it is asked first, naming what stops: not confirmed, nothing is sent; confirmed, it is', async () => {
    await signedIn(false);
    socket.status.next(statusOf('online', [['ACME-143']]));
    desktop.answer = false;
    await actions.act('stop_now');
    expect(desktop.asked.map(({ title }) => title)).toEqual(['Stop your sessions now?']);
    expect(network.sent.filter(({ method }) => method === 'PUT')).toEqual([]);

    desktop.answer = true;
    network.answering(machineAnswer(true)).answering(machineAnswer(true));
    expect(await actions.act('stop_now')).toBe(true);
    expect(network.sent.find(({ method }) => method === 'PUT')?.body).toBe(
      JSON.stringify({ sessions: 'stop' }),
    );
  });

  test('Given an API that does not take the choice, when Pause is chosen, then the window says it was not taken, and the tray still offers Pause', async () => {
    await signedIn(false);
    network.answering(() => new Response('{"code":"INTERNAL"}', { status: 500 }));

    expect(await actions.act('pause')).toBe(false);

    expect(views.current().failure?.said).toContain('did not take your choice');
    expect(views.current().pauseOffered).toEqual(['pause']);
  });
});

describe('Stop, Start and Restart', () => {
  test('Given a session running, when Stop is asked and confirmed, then the question named it, the service is stopped, and the phase said Stopping… before the state', async () => {
    socket.status.next(statusOf('online', [['ACME-143']]));

    await actions.act('stop');

    expect(desktop.asked.map((question) => question.detail)).toEqual([
      '1 session (ACME-143) will fail. Queued ones wait.',
    ]);
    expect(services.ran).toEqual([['runner', 'stop']]);
    expect(phases).toContain('stopping');
    expect(views.current().phase).toBe('online');
  });

  test('Given a session running, when Stop is asked and not confirmed, then nothing is run', async () => {
    socket.status.next(statusOf('online', [['ACME-143']]));
    desktop.answer = false;

    await actions.act('restart');

    expect(services.ran).toEqual([]);
  });

  test('Given no session, when Restart is asked, then nothing is asked first', async () => {
    socket.status.next(statusOf('online'));

    await actions.act('restart');

    expect(desktop.asked).toEqual([]);
    expect(services.ran).toEqual([['runner', 'restart']]);
  });

  test('Given a Runner paired whose service is not installed, when Start is asked, then the service is installed', async () => {
    services.report = reportOf(false, false, true);
    await reports.refresh();

    await actions.act('start');

    expect(services.ran).toEqual([['runner', 'install']]);
  });

  test('Given launchctl refusing, when Start is asked, then the window keeps what it said, and no command to try: there is none in a terminal', async () => {
    services.report = reportOf(true, false, true);
    services.refused.set('start', 'launchctl enable failed: Operation not permitted');
    await reports.refresh();

    await actions.act('start');

    expect(views.current().failure).toEqual({
      said: 'launchctl enable failed: Operation not permitted',
      command: null,
    });
    expect(views.current().phase).toBe('stopped');
  });
});

describe('one command at a time (D157)', () => {
  test('Given Stop under way, when Restart is asked — a second click —, then it is refused and only the first is run', async () => {
    socket.status.next(statusOf('online'));

    const asked = await Promise.allSettled([actions.act('stop'), actions.act('restart')]);

    expect(asked.map((answer) => answer.status)).toEqual(['fulfilled', 'rejected']);
    await expect(actions.act('stop')).resolves.toBe(true);
    expect(services.ran).toEqual([
      ['runner', 'stop'],
      ['runner', 'stop'],
    ]);
  });

  test('Given a pairing waiting, when a variable is saved, then it is refused before anything is asked, in words of its own: the pairing goes on', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();
    const paired = pairing.pair();
    await started();

    await expect(changes.change({ kind: 'remove_variable', name: 'HTTPS_PROXY' })).resolves.toBe(
      false,
    );
    expect(desktop.asked).toEqual([]);
    expect(views.current().failure?.said).toBe(
      'Another change of this machine is under way: try again once it is done.',
    );

    await actions.act('cancel_pairing');
    await paired;
    expect(services.ran).toEqual([]);
  });
});

describe('the machine changed from its page (D206)', () => {
  const VALUE = 'acme-sandbox';

  test('Given a variable given a value, when it is confirmed, then the question names it, never its value; its name is put in the settings and its value in the service, which starts again', async () => {
    const done = await changes.change({ kind: 'set_variable', name: 'GCP_PROJECT', value: VALUE });

    expect(done).toBe(true);
    expect(desktop.asked.map(({ title }) => title)).toEqual(['Give GCP_PROJECT to your sessions?']);
    expect(JSON.stringify(desktop.asked)).not.toContain(VALUE);
    expect(runner.configured).toEqual([['variable', 'add', 'GCP_PROJECT']]);
    expect(services.requests).toEqual([
      { command: 'env', set: [{ name: 'GCP_PROJECT', value: VALUE }], unset: [] },
    ]);
  });

  test('Given a double press on Add, when the second arrives while the first is asked, then it is refused at once, never asked: the first saves, its answer true', async () => {
    const first = changes.change({ kind: 'set_variable', name: 'GCP_PROJECT', value: VALUE });
    const second = changes.change({ kind: 'set_variable', name: 'GCP_PROJECT', value: VALUE });

    expect(await second).toBe(false);
    expect(await first).toBe(true);
    expect(desktop.asked.map(({ title }) => title)).toEqual(['Give GCP_PROJECT to your sessions?']);
    expect(runner.configured).toEqual([['variable', 'add', 'GCP_PROJECT']]);
  });

  test('Given a session running, when a variable is given, then the question says it will fail too; removed, it is asked only then', async () => {
    await changes.change({ kind: 'remove_variable', name: 'HTTPS_PROXY' });
    expect(desktop.asked).toEqual([]);
    expect(services.requests.at(-1)?.unset).toEqual(['HTTPS_PROXY']);
    expect(runner.configured.at(-1)).toEqual(['variable', 'remove', 'HTTPS_PROXY']);

    socket.status.next(statusOf('online', [['ACME-143']]));
    await changes.change({ kind: 'set_variable', name: 'GCP_PROJECT', value: VALUE });
    await changes.change({ kind: 'remove_variable', name: 'HTTPS_PROXY' });

    expect(desktop.asked.map(({ detail }) => detail.split('\n\n').at(-1))).toEqual([
      '1 session (ACME-143) will fail. Queued ones wait.',
      '1 session (ACME-143) will fail. Queued ones wait.',
    ]);
  });

  test.each([
    [{ kind: 'add_cache', path: '~/.cargo/registry/src/../src' }, ['cache', 'add'], true],
    [{ kind: 'remove_cache', path: '~/.cargo/registry/src' }, ['cache', 'remove'], false],
    [{ kind: 'add_no_read', path: '~/.cargo/registry/src' }, ['no-read', 'add'], false],
    [{ kind: 'remove_no_read', path: '~/.cargo/registry/src' }, ['no-read', 'remove'], true],
    [{ kind: 'allow_link', path: '~/.cargo/registry/src' }, ['link-allow', 'add'], true],
    [{ kind: 'disallow_link', path: '~/.cargo/registry/src' }, ['link-allow', 'remove'], false],
  ] as const)(
    'Given %o, when it is asked, then the Runner’s command changes the folder, whole; confirmed first only when it opens the sandbox wider, the dialog naming that same folder',
    async (change, words, asked) => {
      expect(await changes.change(change)).toBe(true);

      const whole = '/Users/bea/.cargo/registry/src';
      expect(runner.configured).toEqual([words.map(String).concat(whole)]);
      expect(desktop.asked.map(({ title }) => title.includes(whole))).toEqual(asked ? [true] : []);
    },
  );

  test('Given a harness’s path, set or looked up again, then each is confirmed, and written through the Runner’s command', async () => {
    await changes.change({ kind: 'set_harness_path', harness: 'claude', path: '/opt/bin/claude' });
    await changes.change({ kind: 'unset_harness_path', harness: 'claude' });

    expect(runner.configured).toEqual([
      ['claude-path', '/opt/bin/claude'],
      ['claude-path', '--unset'],
    ]);
    expect(desktop.asked.map(({ title }) => title)).toEqual([
      'Run your sessions with /opt/bin/claude?',
      'Look up claude again?',
    ]);
  });

  test('Given a change not confirmed, then nothing is run, and it says it was not done', async () => {
    desktop.answer = false;

    expect(await changes.change({ kind: 'add_cache', path: '/Users/bea/.cargo' })).toBe(false);
    expect(await changes.change({ kind: 'set_variable', name: 'A', value: 'b' })).toBe(false);

    expect(runner.configured).toEqual([]);
    expect(services.ran).toEqual([]);
  });

  test('Given the Runner’s command refusing, when a variable is given, then its value is not written, and what it said is kept', async () => {
    runner.configRefusal = 'settings.json is not this machine’s settings';

    expect(await changes.change({ kind: 'set_variable', name: 'A', value: 'b' })).toBe(false);

    expect(services.ran).toEqual([]);
    expect(views.current().failure?.said).toBe('settings.json is not this machine’s settings');
  });

  test('Given the settings read at the start, then the page is told them, kept when a later command answers none', async () => {
    expect(machines.machine.value.settings).toBeNull();
    machineSettings.onApplicationBootstrap();
    await vi.waitFor(() =>
      expect(machines.machine.value.settings).toEqual({
        harnessPaths: {},
        caches: ['/Users/bea/.cargo'],
        noRead: ['/Users/bea/acme-secrets'],
        linkAllow: [],
      }),
    );

    runner.configRefusal = 'refused';
    await changes.change({ kind: 'remove_cache', path: '/Users/bea/.cargo' });

    expect(machines.machine.value.settings?.caches).toEqual(['/Users/bea/.cargo']);
  });
});

describe('the pairing led by the app', () => {
  const LINK = `${CONTROL_PLANE}/settings/runner?code=K7QX-M2PA`;

  test('Given a machine not paired, when it is paired and its code approved, then no browser opened (the application approves it), the Runner paired is stopped, the service installed, and no phase says it stopped on the way', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();

    const paired = pairing.pair();
    await started();
    socket.status.next(statusOf('not_paired', [], { code: null, approveUrl: null }));
    socket.status.next(statusOf('not_paired', [], { code: 'K7QX-M2PA', approveUrl: LINK }));
    socket.status.next(statusOf('not_paired', [], { code: 'K7QX-M2PA', approveUrl: LINK }));
    expect(views.current().phase).toBe('pairing');
    services.report = reportOf(true, true, true);
    socket.status.next(statusOf('online'));
    await paired;

    expect(desktop.opened).toEqual([]);
    expect(runner.urls).toEqual([CONTROL_PLANE]);
    expect(runner.pairing?.stopped).toBe(true);
    expect(services.ran).toEqual([['runner', 'install']]);
    expect(phases).toContain('pairing');
    expect(phases.join(' ')).not.toMatch(/pairing.*stopped/);
    expect(views.current().failure).toBeNull();
  });

  test('Given a control plane that refuses the Runner, when it is paired, then the Runner ended first: what it said is kept with the command to try, and nothing is installed', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();

    const paired = pairing.pair();
    await started();
    runner.pairing?.end({ ok: false, said: 'The control plane did not answer' });
    await paired;

    expect(views.current().failure).toEqual({
      said: 'The control plane did not answer',
      command: `tillerly-runner --url ${CONTROL_PLANE}`,
    });
    expect(services.ran).toEqual([]);
    expect(views.current().phase).toBe('not_paired');
  });

  test('Given a pairing waiting, when it is cancelled, then its Runner is stopped and nothing is said nor installed', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();

    const paired = pairing.pair();
    await started();
    await actions.act('cancel_pairing');
    await paired;

    expect(runner.pairing?.stopped).toBe(true);
    expect(views.current().failure).toBeNull();
    expect(services.ran).toEqual([]);
  });
});

describe('Pair again…', () => {
  const credentialsPath = () => join(dataDir, 'runner', 'credentials.json');
  const paired = async (): Promise<void> => {
    await mkdir(join(dataDir, 'runner'), { recursive: true });
    await writeFile(credentialsPath(), JSON.stringify({ url: CONTROL_PLANE, token: 'tok' }));
  };

  test('Given a machine paired, when it is paired again and confirmed, then its service is stopped and its pairing forgotten', async () => {
    await paired();

    expect(await actions.act('pair_again')).toBe(true);

    expect(desktop.asked).toHaveLength(1);
    expect(services.ran).toEqual([['runner', 'stop']]);
    expect(existsSync(credentialsPath())).toBe(false);
  });

  test('Given a service that does not stop, when the machine is paired again, then its pairing is kept — its Runner runs on with it — and the window says what the service said', async () => {
    await paired();
    services.refused.set('stop', 'launchctl bootout failed: Operation not permitted');

    expect(await actions.act('pair_again')).toBe(false);

    expect(existsSync(credentialsPath())).toBe(true);
    expect(views.current().failure).toEqual({
      said: 'launchctl bootout failed: Operation not permitted',
      command: null,
    });
  });

  test('Given a Runner paired with no service, when it is paired again, then no service is asked to stop and its pairing is forgotten', async () => {
    await paired();
    services.report = reportOf(false, false, true);
    await reports.refresh();

    expect(await actions.act('pair_again')).toBe(true);

    expect(services.ran).toEqual([]);
    expect(existsSync(credentialsPath())).toBe(false);
  });
});

describe('paired again in place of a control plane that is gone (D205)', () => {
  const credentialsPath = () => join(dataDir, 'runner', 'credentials.json');
  const pairedElsewhere = async (): Promise<void> => {
    await mkdir(join(dataDir, 'runner'), { recursive: true });
    await writeFile(
      credentialsPath(),
      JSON.stringify({ url: 'http://127.0.0.1:4999', token: 'tok' }),
    );
  };

  test('Given a pairing with an API this machine no longer has, when it is made anew, then nothing is asked: the service is stopped, the pairing forgotten, and the Runner started to be paired with the API of now', async () => {
    await pairedElsewhere();

    const anew = pairing.anew();
    await started();

    expect(desktop.asked).toEqual([]);
    expect(services.ran).toEqual([['runner', 'stop']]);
    expect(existsSync(credentialsPath())).toBe(false);
    expect(runner.urls).toEqual([CONTROL_PLANE]);
    await actions.act('cancel_pairing');
    await anew;
  });

  test('Given a service that does not stop, when the pairing is made anew, then it is kept and nothing is paired', async () => {
    await pairedElsewhere();
    services.refused.set('stop', 'launchctl bootout failed: Operation not permitted');

    await pairing.anew();

    expect(existsSync(credentialsPath())).toBe(true);
    expect(runner.urls).toEqual([]);
  });
});

describe('the app quit while it pairs', () => {
  test('Given a pairing waiting, when the app shuts down, then the Runner it started is stopped: none is left behind', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();
    const paired = pairing.pair();
    await started();

    await pairing.onApplicationShutdown();
    await paired;

    expect(runner.pairing?.stopped).toBe(true);
    expect(services.ran).toEqual([]);
  });
});

describe('Tillerly Desktop’s update', () => {
  // The view's subscriptions told what the updater and the socket said.
  const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

  const available = async (): Promise<void> => {
    updater.told.next({ kind: 'available', version: '0.4.0' });
    socket.status.next(statusOf('online'));
    await settled();
  };

  test('Given 0.4.0 on the feed, when the application asks it, then This machine offers Download — nothing is downloaded before the person asks', async () => {
    await available();

    expect(views.current().offered).toContain('download_update');
    expect(views.current().lines.update).toBe('Tillerly 0.4.0 is available.');
    expect(updater.downloads).toBe(0);
  });

  test('Given Download asked, when the feed sends it whole, then it is ready and This machine offers Restart to update', async () => {
    await available();
    updater.downloadOutcome = [
      { kind: 'progress', percent: 40 },
      { kind: 'downloaded', version: '0.4.0' },
    ];

    await actions.act('download_update');

    expect(update.state.value).toEqual({ phase: 'ready', version: '0.4.0', percent: 100 });
    expect(views.current().offered).toContain('restart_to_update');
  });

  test('Given a download that fails, when it ends, then it says the download did not finish and offers Try again, which downloads again', async () => {
    await available();
    updater.downloadOutcome = 'refused';

    await actions.act('download_update');
    expect(views.current().lines.update).toBe('The download did not finish.');
    expect(views.current().offered).toContain('retry_update');

    updater.downloadOutcome = [{ kind: 'downloaded', version: '0.4.0' }];
    await actions.act('retry_update');
    expect(update.state.value.phase).toBe('ready');
  });

  test('Given an update ready and two sessions running, when Restart to update is asked and Wait answered, then nothing is installed; answered Update anyway, it installs', async () => {
    await available();
    updater.downloadOutcome = [{ kind: 'downloaded', version: '0.4.0' }];
    await actions.act('download_update');
    socket.status.next(statusOf('online', [['ACME-143'], ['ACME-150']]));
    await settled();
    desktop.answer = false;

    await actions.act('restart_to_update');
    expect(desktop.asked.at(-1)).toMatchObject({
      title: '2 sessions are running. Updating stops them.',
      confirm: 'Update anyway',
      cancel: 'Wait',
    });
    expect(updater.installed).toBe(false);

    desktop.answer = true;
    await actions.act('restart_to_update');
    expect(updater.installed).toBe(true);
  });

  test('Given no update ready, when Restart to update is asked, then it is refused, and nothing is installed', async () => {
    await expect(actions.act('restart_to_update')).rejects.toThrow('No newer version');
    expect(updater.installed).toBe(false);
  });

  test('Given a feed that refuses with the whole response in its message, when it is read, then only the message’s first line is logged — never its headers nor its cookies', async () => {
    const warned = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    updater.checkRefusal = new Error(
      '404 \n"method: GET url: https://github.com/tillerly/tillerly-desktop/releases.atom\n\nHeaders: {\n  "set-cookie": ["_gh_sess=abc"]\n}',
    );

    await update.check();

    expect(warned).toHaveBeenCalledWith('The feed was not read: 404');
    expect(warned.mock.calls.flat().join('\n')).not.toContain('_gh_sess');
    warned.mockRestore();
  });
});

describe('Tillerly Desktop’s windows (D180)', () => {
  const shellWith = (started: AppOptions): { shell: RunnerAppService; ipc: AppIpcService } => {
    const optional = new OptionalUtils();
    const ipc = new AppIpcService(
      desktop,
      views,
      actions,
      machines,
      changes,
      mutes,
      new AppConfirmationsService(socket, desktop, words),
      update,
      starts,
      signIn,
      new ErrorUtils(),
    );
    const shell = new RunnerAppService(
      desktop,
      views,
      actions,
      ipc,
      login,
      new TrayMenuUtils(words, optional),
      new ErrorUtils(),
      settings,
      new DashboardLinksUtils(optional),
      tokens,
      starts,
      started,
    );
    return { shell, ipc };
  };

  test('Given the application started by its person, then the dashboard’s window opens as it is; the Dock’s icon and a later start bring it forward, the later start’s --url used from then on, unsaved', () => {
    const { shell } = shellWith(options);
    shell.onApplicationBootstrap();
    desktop.activated();
    desktop.secondInstance({ url: 'https://other.acme.example', link: null });

    expect(desktop.dashboards).toEqual([null, null, null]);
    expect(desktop.windows).toEqual([]);
    expect(settings.controlPlane.value).toBe('https://other.acme.example');
    expect(existsSync(join(dataDir, 'runner', 'app.json'))).toBe(false);
    shell.onApplicationShutdown();
  });

  test('Given a sign-in kept, when a later start names another control plane, then the token is forgotten: one control plane’s sign-in never goes to another; the same one keeps it', async () => {
    const { shell } = shellWith(options);
    shell.onApplicationBootstrap();
    await tokens.keep({ token: 'desktop-sign-in-token-of-bea', controlPlane: CONTROL_PLANE });

    desktop.secondInstance({ url: CONTROL_PLANE, link: null });
    expect(tokens.token()).toBe('desktop-sign-in-token-of-bea');
    const OTHER = 'https://other.acme.example';
    const bearersTo = (controlPlane: string) =>
      new Set(
        network.sent
          .filter(({ url }) => url.startsWith(controlPlane))
          .map(({ headers }) => headers.authorization),
      );
    // The pause is read again at each change of the control plane: every read of this test answered.
    Array.from({ length: 10 }).forEach(() =>
      network.answering(() => new Response('{}', { status: 200 })),
    );
    pauses.onApplicationBootstrap();
    await vi.waitFor(() =>
      expect(bearersTo(CONTROL_PLANE)).toEqual(new Set(['Bearer desktop-sign-in-token-of-bea'])),
    );
    desktop.secondInstance({ url: OTHER, link: null });

    await vi.waitFor(() => expect(tokens.token()).toBeNull());
    await vi.waitFor(() => expect(bearersTo(OTHER)).toEqual(new Set([undefined])));
    pauses.onApplicationShutdown();
    shell.onApplicationShutdown();
  });

  test('Given a link of the hand-off page, at the start, from a later start or from macOS, then the dashboard’s window opens its page; a link of another page opens the window as it is', () => {
    const { shell } = shellWith({
      url: options.url,
      login: false,
      packaged: false,
      node: options.node,
      bundleDir: options.bundleDir,
      testRunner: options.testRunner,
      updateFeed: options.updateFeed,
      repairAfterMs: options.repairAfterMs,
      translated: options.translated,
      dashboardServer: null,
      link: 'tillerly://join#invitation-token',
    });
    shell.onApplicationBootstrap();
    desktop.secondInstance({ url: null, link: 'tillerly://password#reset-token' });
    desktop.outsideLink('tillerly://settings/runner?code=K7QX-M2PA');

    expect(desktop.dashboards).toEqual(['/join#invitation-token', '/password#reset-token', null]);
    shell.onApplicationShutdown();
  });

  test('Given the bridge, then the dashboard’s calls are its window’s alone, a confirmation’s its own; what the page sends is read with its schema first', async () => {
    const { ipc } = shellWith(options);
    ipc.register();
    const start = desktop.handlers.get('tillerly-desktop:start');
    expect(await start?.handler(undefined)).toEqual(signIn.shown.value);
    expect(await desktop.handlers.get('tillerly-desktop:machine')?.handler(undefined)).toEqual(
      machines.machine.value,
    );
    expect(
      Array.from(desktop.handlers.entries()).filter(
        ([channel, { window }]) =>
          window !== (channel.startsWith('tillerly-desktop:') ? 'dashboard' : 'confirmation'),
      ),
    ).toEqual([]);

    const changed = desktop.handlers.get('tillerly-desktop:change-machine');
    expect(() => changed?.handler({ kind: 'add_cache', path: 'relative/path' })).toThrow();
    expect(() => changed?.handler({ kind: 'set_variable', name: 'PATH', value: 'x' })).toThrow();
    const acted = desktop.handlers.get('tillerly-desktop:act-on-machine');
    expect(() => acted?.handler('quit')).toThrow();
    expect(runner.configured).toEqual([]);
    expect(desktop.quitted).toBe(false);
  });

  test('Given an action the machine does not offer now, when the page asks it, then nothing is done: a page cannot run a command of the machine at a moment it chooses', async () => {
    const { ipc } = shellWith(options);
    ipc.register();
    expect(machines.machine.value.actions).not.toContain('start');

    await desktop.handlers.get('tillerly-desktop:act-on-machine')?.handler('start');
    await Promise.resolve();

    expect(services.ran).toEqual([]);
  });

  test('Given a change the application fails at — another command runs —, when the page asks it, then it is told it was not done', async () => {
    const { ipc } = shellWith(options);
    ipc.register();
    commands.busy.next('pairing');

    const changed = desktop.handlers.get('tillerly-desktop:change-machine');
    expect(await changed?.handler({ kind: 'remove_cache', path: '/Users/bea/.cargo' })).toBe(false);
  });

  test('Given the tray, when Open Tillerly and the machine’s page are asked, then the dashboard’s window opens them, never the browser', async () => {
    await actions.act('open_tillerly');
    await actions.act('open_machine');

    expect(desktop.dashboards).toEqual([null, '/settings/runner']);
    expect(desktop.opened).toEqual([]);
  });

  test('Given the window on the join page a link opened, when Open Tillerly or the Dock’s icon is asked, then the window goes to the dashboard’s root; on a page of the dashboard it stays where it is', async () => {
    const { shell } = shellWith(options);
    shell.onApplicationBootstrap();
    desktop.dashboards.length = 0;
    desktop.shown = '/join';

    await actions.act('open_tillerly');
    desktop.activated();
    desktop.shown = '/t/acme/work';
    await actions.act('open_tillerly');

    await vi.waitFor(() => expect(desktop.dashboards).toEqual(['/', '/', null]));
    shell.onApplicationShutdown();
  });
});

describe('Show the logs (D205)', () => {
  test('Given the logs in a file the system opens, when they are shown, then nothing is said; when it answers why it did not, the menu and the page say it, until they open', async () => {
    await actions.act('show_logs');
    expect(desktop.openedPaths).toEqual([LAUNCHD_LOGS]);
    expect(views.current().machine.logsNotOpened).toBeNull();

    desktop.openPathSays = 'Failed to open path';
    await actions.act('show_logs');
    expect(views.current().machine.logsNotOpened).toBe('Failed to open path');
    expect(machines.machine.value.logs.notOpened).toBe('Failed to open path');

    desktop.openPathSays = '';
    await actions.act('show_logs');
    expect(views.current().machine.logsNotOpened).toBeNull();
  });

  test('Given logs read by a command — systemd’s journal —, when they are shown, then nothing is opened: the window shows This machine, which names the command', async () => {
    services.report = reportOf(true, true, true, false, SYSTEMD_LOGS);
    await reports.refresh();

    await actions.act('show_logs');

    expect(desktop.openedPaths).toEqual([]);
    expect(desktop.dashboards).toEqual(['/settings/runner']);
    expect(machines.machine.value.logs.command).toBe(SYSTEMD_LOGS);
  });
});

describe('a Machine confirmation’s window opened again (D220)', () => {
  test('Given a job asking whose window the person closed, when the tray or the page asks it, then the window opens again; with none asking, nothing opens', async () => {
    machineConfirmations.onApplicationBootstrap();
    socket.status.next(statusOf('online', [], null, [ASKED]));
    expect(desktop.windows).toHaveLength(1);

    await actions.act('open_confirmation');
    expect(desktop.windows).toHaveLength(2);

    socket.status.next(statusOf('online'));
    await actions.act('open_confirmation');
    expect(desktop.windows).toHaveLength(2);
    machineConfirmations.onApplicationShutdown();
  });
});

describe('the pairing started by the application (D180)', () => {
  const autoPairing = (): AppAutoPairingService => {
    const service = new AppAutoPairingService(
      views,
      tokens,
      pairing,
      new AppIpcService(
        desktop,
        views,
        actions,
        machines,
        changes,
        mutes,
        new AppConfirmationsService(socket, desktop, words),
        update,
        starts,
        signIn,
        new ErrorUtils(),
      ),
    );
    service.onApplicationBootstrap();
    return service;
  };

  test('Given a machine never paired, when the person signs in, then the Runner is started to be paired, once', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();
    const service = autoPairing();
    expect(runner.pairing).toBeNull();

    await tokens.keep({ token: 'desktop-sign-in-token-of-bea', controlPlane: CONTROL_PLANE });
    await started();
    expect(views.current().phase).toBe('pairing');
    service.onApplicationShutdown();
  });

  test('Given the service an installation removed left behind, its data folder new, when the person signs in, then the Runner is started to be paired: no pairing was forgotten here', async () => {
    services.report = reportOf(true, true, false);
    await reports.refresh();
    const service = autoPairing();

    await tokens.keep({ token: 'desktop-sign-in-token-of-bea', controlPlane: CONTROL_PLANE });
    await started();
    expect(views.current().phase).toBe('pairing');
    service.onApplicationShutdown();
  });

  test('Given a machine whose pairing was forgotten (revoked), when the person signs in, then nothing starts: Pair again is This machine’s', async () => {
    services.report = reportOf(true, false, false, true);
    await reports.refresh();
    const service = autoPairing();

    await tokens.keep({ token: 'desktop-sign-in-token-of-bea', controlPlane: CONTROL_PLANE });

    expect(views.current().phase).toBe('not_paired');
    expect(runner.pairing).toBeNull();
    service.onApplicationShutdown();
  });
});
