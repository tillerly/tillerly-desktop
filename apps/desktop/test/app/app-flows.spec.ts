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
import type { RunnerConfig } from '../../src/config/config.interface';
import { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { AppActionsService } from '../../src/app/app-actions.service';
import { AppAutoPairingService } from '../../src/app/app-auto-pairing.service';
import { AppConfirmationsService } from '../../src/app/app-confirmations.service';
import { AppIpcService } from '../../src/app/app-ipc.service';
import { RunnerAppService } from '../../src/app/runner-app.service';
import { DashboardLinksUtils } from '../../src/app/utils/dashboard-links.utils';
import { TrayMenuUtils } from '../../src/app/utils/tray-menu.utils';
import { AppEnvironmentService } from '../../src/app/app-environment.service';
import { AppLoginService } from '../../src/app/app-login.service';
import { AppPairingService } from '../../src/app/app-pairing.service';
import { AppMutesService } from '../../src/app/app-mutes.service';
import { NotificationMutesUtils } from '../../src/app/utils/notification-mutes.utils';
import { AppSettingsService } from '../../src/app/app-settings.service';
import { AppUpdatesService } from '../../src/app/app-updates.service';
import { AppViewService } from '../../src/app/app-view.service';
import { ConfirmationsService } from '../../src/app/confirmations.service';
import { LoginItemsRegistry } from '../../src/app/login/login-items.registry';
import { RunnerAppBusy } from '../../src/app/runner-app.errors';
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
import { CONTROL_PLANE, reportOf, statusOf } from './app-fixtures';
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
let environment: AppEnvironmentService;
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
  tokens = new SignInTokenService(new KeychainInMemory(), new JsonFileService(), optional, config);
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
    optional,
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
  environment = new AppEnvironmentService(confirmations, commands);
  actions = new AppActionsService(
    views,
    commands,
    confirmations,
    update,
    pairing,
    desktop,
    words,
    pauses,
    readiness,
  );
  await reports.refresh();
  phases = [];
  views.view.subscribe((view) => phases.push(view.phase));
});

afterEach(async () => {
  pauses.onApplicationShutdown();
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
    await tokens.keep('desktop-sign-in-token-of-bea');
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
    await tokens.keep('desktop-sign-in-token-of-bea');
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

  test('Given a pairing waiting, when a variable is saved, then it is refused: the pairing goes on', async () => {
    services.report = reportOf(false, false, false);
    await reports.refresh();
    const paired = pairing.pair();
    await started();

    await expect(environment.save({ set: [], unset: ['HTTPS_PROXY'] })).rejects.toThrow(
      RunnerAppBusy,
    );

    await actions.act('cancel_pairing');
    await paired;
    expect(services.ran).toEqual([]);
  });
});

describe('Environment of the sessions', () => {
  test('Given a variable typed and one removed, when saved with a session running and confirmed, then the Runner’s service is written again with the variable and its value, and without the one removed', async () => {
    socket.status.next(statusOf('online', [['ACME-143']]));

    const saved = await environment.save({
      set: [{ name: 'GCP_PROJECT', value: 'acme-sandbox' }],
      unset: ['HTTPS_PROXY'],
    });

    expect(saved).toBe(true);
    expect(desktop.asked.map((question) => question.title)).toEqual([
      'Save, and restart the Runner?',
    ]);
    expect(services.requests).toEqual([
      {
        command: 'env',
        set: [{ name: 'GCP_PROJECT', value: 'acme-sandbox' }],
        unset: ['HTTPS_PROXY'],
      },
    ]);
  });

  test('Given a save not confirmed, when it is asked, then it says so and runs nothing: the window keeps what was typed', async () => {
    socket.status.next(statusOf('online', [['ACME-143']]));
    desktop.answer = false;

    expect(await environment.save({ set: [], unset: ['HTTPS_PROXY'] })).toBe(false);
    expect(services.ran).toEqual([]);
  });
});

describe('a save the Runner refuses', () => {
  test('Given launchctl refusing, when a variable is saved, then it says it was not: the window keeps what was typed, beside what the Runner said', async () => {
    services.refused.set('env', 'launchctl bootstrap failed: Input/output error');

    const saved = await environment.save({
      set: [{ name: 'GCP_PROJECT', value: 'acme-sandbox' }],
      unset: [],
    });

    expect(saved).toBe(false);
    expect(views.current().failure?.said).toBe('launchctl bootstrap failed: Input/output error');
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
      pairing,
      environment,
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
      optional,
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
    await tokens.keep('desktop-sign-in-token-of-bea');

    desktop.secondInstance({ url: CONTROL_PLANE, link: null });
    expect(tokens.token()).toBe('desktop-sign-in-token-of-bea');
    desktop.secondInstance({ url: 'https://other.acme.example', link: null });

    await vi.waitFor(() => expect(tokens.token()).toBeNull());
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
      dashboardServer: null,
      link: 'tillerly://join#invitation-token',
    });
    shell.onApplicationBootstrap();
    desktop.secondInstance({ url: null, link: 'tillerly://password#reset-token' });
    desktop.outsideLink('tillerly://settings/runner?code=K7QX-M2PA');

    expect(desktop.dashboards).toEqual(['/join#invitation-token', '/password#reset-token', null]);
    shell.onApplicationShutdown();
  });

  test('Given the bridge, when the dashboard calls openThisMachine, then This machine opens; the call is the dashboard window’s alone, This machine’s calls its own', async () => {
    const { ipc } = shellWith(options);
    ipc.register();
    const bridge = desktop.handlers.get('tillerly-desktop:open-this-machine');
    await bridge?.handler(undefined);
    await vi.waitFor(() => expect(desktop.windows).toEqual(['Tillerly Runner']));

    expect(bridge?.window).toBe('dashboard');
    // This machine's API's start: the dashboard's window's to read, as it is told it.
    const start = desktop.handlers.get('tillerly-desktop:start');
    expect(start?.window).toBe('dashboard');
    expect(await start?.handler(undefined)).toEqual(signIn.shown.value);
    expect(
      ['tillerly-desktop:try-again', 'tillerly-desktop:show-copy'].map(
        (channel) => desktop.handlers.get(channel)?.window,
      ),
    ).toEqual(['dashboard', 'dashboard']);
    expect(
      Array.from(desktop.handlers.entries())
        .filter(([channel]) => channel.startsWith('runner-app:'))
        .every(([, registered]) => registered.window === 'this_machine'),
    ).toBe(true);
  });

  test('Given the tray, when Open Tillerly and a page of the dashboard are asked, then the dashboard’s window opens them, never the browser', async () => {
    await actions.act('open_tillerly');
    await actions.act('open_policies');

    expect(desktop.dashboards).toEqual([null, '/policies']);
    expect(desktop.opened).toEqual([]);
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
        pairing,
        environment,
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

    await tokens.keep('desktop-sign-in-token-of-bea');
    await started();
    expect(views.current().phase).toBe('pairing');
    service.onApplicationShutdown();
  });

  test('Given the service an installation removed left behind, its data folder new, when the person signs in, then the Runner is started to be paired: no pairing was forgotten here', async () => {
    services.report = reportOf(true, true, false);
    await reports.refresh();
    const service = autoPairing();

    await tokens.keep('desktop-sign-in-token-of-bea');
    await started();
    expect(views.current().phase).toBe('pairing');
    service.onApplicationShutdown();
  });

  test('Given a machine whose pairing was forgotten (revoked), when the person signs in, then nothing starts: Pair again is This machine’s', async () => {
    services.report = reportOf(true, false, false, true);
    await reports.refresh();
    const service = autoPairing();

    await tokens.keep('desktop-sign-in-token-of-bea');

    expect(views.current().phase).toBe('not_paired');
    expect(runner.pairing).toBeNull();
    service.onApplicationShutdown();
  });
});
