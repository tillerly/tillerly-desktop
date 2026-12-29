import { Subject, type Subscription } from 'rxjs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import type { HarnessReportsInput } from '../../src/harnesses/harnesses.interface';
import type {
  HarnessReport,
  HarnessUsageReport,
} from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import type {
  PairedRunnerRef,
  RunnerStreamEvent,
  RunnerWait,
} from '../../src/runners/runners.interface';
import type { RunnersService } from '../../src/runners/runners.service';
import { remoteRunnerOver } from './remote-runner-fixtures';
import { RunnerCapabilitiesUtils } from '../../src/runs/remote-runner/utils/runner-capabilities.utils';
import { JOB_ACCEPT_TIMEOUT_MS } from '../../src/runs/remote-runner/remote-runner.constants';

// RemoteRunner, the API's side of the Runners' link, over doubles: no job without a Runner that
// said hello, each member's jobs on their own Runner's stream only, a job over the stream and its
// outcome over POSTs, a stream that closes and the tolerance period, restarts, the configuration,
// the scans, the harnesses' reports and the usage, and the job as the Runner parses it.

// What a Runner of this version says of its wire in its hello (D117).
const WIRE = {
  protocolVersion: RUNNER_PROTOCOL_VERSION,
  capabilities: [],
  version: '0.1.0',
};
import {
  RUNNER_KEEPALIVE_MS,
  RUNNER_PROTOCOL_VERSION,
  RUNNER_RECONNECT_TOLERANCE_MS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { RUNNER_UPDATE } from '@tillerly/runner/protocol/runners/runners.constants';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { RUNNER_DISCONNECTED } from '../../src/runs/runs.constants';
import type { RunFollowing, RunnerArrival } from '../../src/runs/runs.interface';
import type {
  RunJob,
  RunLogLine,
  RunnerResult,
} from '@tillerly/runner/protocol/runs/runs.interface';
import type { InitEvent } from '@tillerly/runner/protocol/runs/runs.types';
import { runJobSchema } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import type { ProjectScansService } from '../../src/projects/project-scans.service';
import type { ProjectsService } from '../../src/projects/projects.service';
import type { SettingsService } from '../../src/settings/settings.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import type { RunnerScanBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import {
  runnerLinkOver,
  runnerStreamsOver,
  runnerOfMember,
  runnerOwnersOver,
  userOfMember,
} from '../runners/runner-owners-fixtures';

// What RunnersService answers of a member whose Runner is not connected, as this spec's double words it.
const offlineWait = (owner: OwnerRef): RunnerWait => ({
  state: 'offline',
  reason: `${owner.memberId} is offline`,
});

const JOB: RunJob = {
  runId: 'run-1',
  harnessKey: 'claude',
  model: 'sonnet',
  timeoutMs: 60_000,
  prompt: 'Triage the logs',
  policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
  resumeSessionId: null,
  workspace: {
    kind: 'repository',
    source: 'folder',
    project: {
      id: 'p1',
      name: 'checkout',
      remoteUrl: null,
      cloneUrl: null,
      baseBranch: null,
      sshKeyPath: null,
    },
  },
  unreachableHosts: ['bitbucket.org', '*.bitbucket.org'],
  memberPolicy: { commands: [], destinations: [], secrets: [] },
  secrets: { harnessApiKey: null, mcpServers: {}, runToken: 'run-token' },
  logSeq: 1,
  tenant: { id: 'org-1', name: 'Acme' },
};

// A capability every job of a test needs: the rule of RunnerCapabilitiesUtils over a table of the
// test's, the API's being empty until a mechanism is added after version 2 of the channel.
const NEEDED = 'a-later-mechanism';
class NeedingEveryJob extends RunnerCapabilitiesUtils {
  protected override readonly needs = [{ capability: NEEDED, neededBy: () => true }];
}

const TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';

// Two members of one organization, each with their Runner (D6).
const DORA: OwnerRef = { tenantId: 'org-1', memberId: 'member-dora' };
const BEA: OwnerRef = { tenantId: 'org-1', memberId: 'member-bea' };
const RUNNER_OF: Record<string, PairedRunnerRef> = {
  [DORA.memberId]: runnerOfMember(DORA, 'MacBook'),
  [BEA.memberId]: runnerOfMember(BEA, 'ThinkPad'),
};

// A reporter that keeps what reached it.
const recorder = () => {
  const lines: RunLogLine[] = [];
  const inits: InitEvent[] = [];
  const unattended: (string | null)[] = [];
  const report: RunFollowing = {
    logs: (batch) => {
      lines.push(...batch);
      return Promise.resolve();
    },
    init: (e) => inits.push(e),
    unattended: (reason) => unattended.push(reason),
  };
  return { report, lines, inits, unattended };
};

// Whether a promise has settled, without waiting for it.
const settled = async (promise: Promise<RunnerResult>): Promise<boolean> => {
  const pending = Symbol('pending');
  return (await Promise.race([promise, Promise.resolve(pending)])) !== pending;
};

// The API's side of the link over stand-ins of the settings and of the Runners' rows, with the real
// presence, and each member's Runner's stream subscribed as Nest subscribes it for
// GET /api/runner/events.
const linked = (capabilities = new RunnerCapabilitiesUtils()) => {
  const { streams, presence } = runnerLinkOver();
  const revocations = new Subject<string>();
  const reports: ({ userId: string } & HarnessReportsInput)[] = [];
  // Set, the database refuses the reports.
  const recording: { failure: Error | null } = { failure: null };
  const usages: { userId: string; reading: HarnessUsageReport }[] = [];
  const scans: { runner: PairedRunnerRef; body: RunnerScanBody }[] = [];
  const { remote, controller } = remoteRunnerOver({
    settings: {
      reposRootOf: (userId: string) => Promise.resolve(`/Users/${userId}/repos`),
    } as unknown as SettingsService,
    projects: {
      placedPathsOf: (owner: OwnerRef) =>
        Promise.resolve([`/Users/${owner.memberId}/repos/checkout`]),
    } as unknown as ProjectsService,
    scans: {
      reported: (runner: PairedRunnerRef, body: RunnerScanBody) => {
        scans.push({ runner, body });
        return Promise.resolve();
      },
    } as unknown as ProjectScansService,
    harnesses: {
      configuredBinaries: () =>
        Promise.resolve([{ key: 'claude', binaryPath: null, authMode: 'account' }]),
      recordReports: (userId: string, input: HarnessReportsInput) => {
        reports.push({
          userId,
          reports: input.reports,
          askedAt: input.askedAt,
          machine: input.machine,
        });
        return recording.failure ? Promise.reject(recording.failure) : Promise.resolve();
      },
    } as unknown as HarnessesService,
    usage: {
      record: (userId: string, reading: HarnessUsageReport) => {
        usages.push({ userId, reading });
        return Promise.resolve();
      },
    } as unknown as HarnessUsageService,
    capabilities,
    runners: {
      revocations,
      // A pairing or a revocation of a member's Runner; none in this spec.
      changes: new Subject<string>(),
      // The versions' rule is RunnersService's, over the real repository (runners.spec.ts).
      greet: () => Promise.resolve(),
      waitOf: (owner: OwnerRef) =>
        Promise.resolve(presence.isConnected(userOfMember(owner)) ? null : offlineWait(owner)),
    } as unknown as RunnersService,
    streams,
  });
  const events: RunnerStreamEvent[] = [];
  const eventsOf: Record<string, RunnerStreamEvent[]> = {
    [DORA.memberId]: events,
    [BEA.memberId]: [],
  };
  const arrivals: RunnerArrival[] = [];
  remote.onConnect((arrival) => {
    arrivals.push(arrival);
    return Promise.resolve();
  });
  const connect = (owner: OwnerRef = DORA): Subscription =>
    remote
      .open(RUNNER_OF[owner.memberId])
      .subscribe((event) => eventsOf[owner.memberId].push(event));
  const greet = (runs: RunnerArrival['runs'] = [], owner: OwnerRef = DORA) =>
    remote.hello(RUNNER_OF[owner.memberId], { ...WIRE, harnesses: [], runs });
  const greetHaving = (had: string[]) =>
    remote.hello(RUNNER_OF[DORA.memberId], {
      protocolVersion: WIRE.protocolVersion,
      version: WIRE.version,
      capabilities: had,
      harnesses: [],
      runs: [],
    });
  const runner = RUNNER_OF[DORA.memberId];
  return {
    remote,
    controller,
    presence,
    revocations,
    events,
    eventsOf,
    arrivals,
    connect,
    greet,
    greetHaving,
    runner,
    reports,
    usages,
    scans,
    recording,
  };
};

const named = (events: RunnerStreamEvent[]) => events.filter((event) => event.type);

// A job is handed over once the person of its owner is read (D175): the few turns of the microtasks it
// takes, the fake timers aside.
const handedOver = async (): Promise<void> => {
  for (const _turn of Array.from({ length: 10 })) {
    await Promise.resolve();
  }
};

afterEach(() => vi.useRealTimers());

describe('RemoteRunner: no Runner, no job', () => {
  test("Given the owner's Runner not connected, or not said hello, when a job is handed over, then it is refused, and the member's sessions wait with their Runner's reason", async () => {
    const { remote, connect } = linked();

    await expect(remote.waitOf(DORA)).resolves.toEqual(offlineWait(DORA));
    await expect(remote.run(DORA, JOB, recorder().report)).rejects.toMatchObject({
      code: 'RUNNER_NOT_RUNNING',
    });

    connect();
    await expect(remote.waitOf(DORA)).resolves.toEqual(offlineWait(DORA));
  });

  test("Given a member's Runner connected, when a second one of that member opens a stream, says hello twice, or says hello with no stream, then it is refused; another member's opens its own", async () => {
    const first = linked();
    expect(() => first.remote.open(first.runner)).not.toThrow();
    first.connect();

    expect(() => first.remote.open(first.runner)).toThrow('This machine is already connected');
    expect(() => first.connect(BEA)).not.toThrow();
    await first.greet();
    await expect(first.greet()).rejects.toMatchObject({ code: 'RUNNER_ALREADY_GREETED' });
    await expect(linked().greet()).rejects.toMatchObject({ code: 'RUNNER_NOT_CONNECTED' });
    await expect(
      first.remote.hello(
        { runnerId: 'runner-revoked', userId: userOfMember(BEA), name: 'ThinkPad' },
        { ...WIRE, harnesses: [], runs: [] },
      ),
    ).rejects.toMatchObject({ code: 'RUNNER_NOT_CONNECTED' });
  });

  test("Given a Runner's hello, when the listener has not handled the runs it reports yet, then its member's jobs still wait, and once it has they do not", async () => {
    const { remote, presence, connect } = linked();
    const handled: (() => void)[] = [];
    remote.onConnect(() => new Promise<void>((resolve) => handled.push(resolve)));
    connect();

    const greeted = remote.hello(RUNNER_OF[DORA.memberId], { ...WIRE, harnesses: [], runs: [] });
    await vi.waitFor(() => expect(handled).toHaveLength(1));
    expect(presence.isConnected(userOfMember(DORA))).toBe(false);

    handled[0]?.();
    await greeted;
    expect(presence.isConnected(userOfMember(DORA))).toBe(true);
    await expect(remote.waitOf(DORA)).resolves.toBeNull();
  });
});

describe('RemoteRunner: each member their own Runner (D55)', () => {
  test("Given two members' Runners connected, when a job of one is handed over, then it is written on its owner's stream only, and only its owner's Runner may report it", async () => {
    const { remote, controller, eventsOf, connect, greet } = linked();
    connect(DORA);
    connect(BEA);
    await greet([], DORA);
    await greet([], BEA);

    const outcome = remote.run(BEA, JOB, recorder().report);
    await handedOver();
    await Promise.resolve();

    expect(named(eventsOf[BEA.memberId])).toEqual([{ type: 'job', data: JOB }]);
    expect(named(eventsOf[DORA.memberId])).toEqual([]);
    expect(() => controller.accepted(RUNNER_OF[DORA.memberId], 'run-1')).toThrow(
      'The API follows no run run-1',
    );
    expect(() =>
      controller.result(RUNNER_OF[DORA.memberId], 'run-1', {
        ended: 'finished',
        result: null,
        failure: 'forged',
        failureKind: 'other' as const,
        sessionId: null,
        sandbox: null,
        refusedFolders: [],
      }),
    ).toThrow('The API follows no run run-1');
    controller.result(RUNNER_OF[BEA.memberId], 'run-1', {
      ended: 'finished',
      result: null,
      failureKind: null,
      failure: null,
      sessionId: 's-1',
      sandbox: null,
      refusedFolders: [],
    });
    await expect(outcome).resolves.toMatchObject({ failure: null, sessionId: 's-1' });
  });

  test("Given a member's Runner whose stream closes, when the other member's Runner stays, then only the first one's runs wait for it", async () => {
    vi.useFakeTimers();
    const { remote, controller, connect, greet } = linked();
    const dora = connect(DORA);
    connect(BEA);
    await greet([], DORA);
    await greet([], BEA);
    const ofDora = recorder();
    const ofBea = recorder();
    const doraRun = remote.run(DORA, JOB, ofDora.report);
    const beaRun = remote.run(BEA, { ...JOB, runId: 'run-2' }, ofBea.report);
    await handedOver();
    controller.accepted(RUNNER_OF[DORA.memberId], 'run-1');
    controller.accepted(RUNNER_OF[BEA.memberId], 'run-2');

    dora.unsubscribe();
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS);

    await expect(doraRun).resolves.toMatchObject({ failure: RUN_ENDINGS.runnerStopped });
    expect(ofDora.unattended).toEqual([RUNNER_DISCONNECTED]);
    expect(ofBea.unattended).toEqual([]);
    expect(await settled(beaRun)).toBe(false);
    await expect(remote.waitOf(BEA)).resolves.toBeNull();
  });

  test("Given a member's Runner holding a run, when the member revokes it or pairs another one, then the run ends at once, its stream closes, and the other member's is untouched", async () => {
    const { remote, revocations, events, eventsOf, connect, greet } = linked();
    let closed = false;
    remote.open(RUNNER_OF[DORA.memberId]).subscribe({
      next: (event) => events.push(event),
      complete: () => (closed = true),
    });
    connect(BEA);
    await greet([], DORA);
    await greet([], BEA);
    const doraRun = remote.run(DORA, JOB, recorder().report);
    const beaRun = remote.run(BEA, { ...JOB, runId: 'run-2' }, recorder().report);
    await handedOver();

    revocations.next(userOfMember(DORA));

    await expect(doraRun).resolves.toMatchObject({ failure: RUN_ENDINGS.runnerRevoked });
    expect(closed).toBe(true);
    await expect(remote.waitOf(DORA)).resolves.toEqual(offlineWait(DORA));
    expect(await settled(beaRun)).toBe(false);
    expect(named(eventsOf[BEA.memberId])).toEqual([
      { type: 'job', data: { ...JOB, runId: 'run-2' } },
    ]);
  });
});

describe('RemoteRunner: a job over the stream, its outcome over POSTs', () => {
  test('Given a Runner that said hello, when a job is handed over, then it is written on the stream, and its lines, its start and its result come back to the dispatch', async () => {
    // given
    const { remote, controller, events, connect, greet } = linked();
    connect();
    await greet();
    const { report, lines, inits } = recorder();

    // when
    const outcome = remote.run(DORA, JOB, report);
    await handedOver();
    await Promise.resolve();
    controller.accepted(RUNNER_OF[DORA.memberId], 'run-1');
    await controller.logs(RUNNER_OF[DORA.memberId], 'run-1', {
      lines: [{ seq: 2, kind: 'text', message: 'Reading' }],
    });
    controller.init(RUNNER_OF[DORA.memberId], 'run-1', {
      type: 'init',
      sessionId: 'session-1',
      mcpServers: [],
    });
    controller.result(RUNNER_OF[DORA.memberId], 'run-1', {
      ended: 'finished',
      result: null,
      failureKind: null,
      failure: null,
      sessionId: 's-1',
      sandbox: null,
      refusedFolders: [],
    });

    // then
    await expect(remote.waitOf(DORA)).resolves.toBeNull();
    expect(named(events)).toEqual([{ type: 'job', data: JOB }]);
    expect(lines).toEqual([{ seq: 2, kind: 'text', message: 'Reading' }]);
    expect(inits.map((event) => event.sessionId)).toEqual(['session-1']);
    await expect(outcome).resolves.toEqual({
      result: null,
      failure: null,
      failureKind: null,
      sessionId: 's-1',
      sandbox: null,
      refusedFolders: [],
    });
  });

  test('Given a job the Runner could not start, when it says why, then the run is refused with its reason, and the folder it names (D206)', async () => {
    const { remote, controller, connect, greet } = linked();
    connect();
    await greet();

    const outcome = remote.run(DORA, JOB, recorder().report);
    await handedOver();
    await Promise.resolve();
    controller.result(RUNNER_OF[DORA.memberId], 'run-1', {
      ended: 'not_started',
      reason: 'checkout cannot be checked out',
      refusedFolders: [{ kind: 'link', path: '/Users/dora/checkout/shared' }],
    });

    await expect(outcome).rejects.toThrow('checkout cannot be checked out');
    await expect(outcome).rejects.toMatchObject({
      refusedFolders: [{ kind: 'link', path: '/Users/dora/checkout/shared' }],
    });
  });

  test("Given a job that needs a capability its owner's Runner did not say in its hello, when it is handed over, then it is refused RUNNER_LACKS_CAPABILITY, naming how to update, before anything is written; a Runner that said it is handed the job (D137)", async () => {
    // given: a capability the jobs of this test need — the API's table is empty until one is added
    const older = linked(new NeedingEveryJob());
    older.connect();
    await older.greetHaving(['another']);
    const newer = linked(new NeedingEveryJob());
    newer.connect();
    await newer.greetHaving([NEEDED]);

    // when
    const refused = older.remote.run(DORA, JOB, recorder().report);
    void newer.remote.run(DORA, JOB, recorder().report);
    await handedOver();

    // then
    await expect(refused).rejects.toMatchObject({ code: 'RUNNER_LACKS_CAPABILITY' });
    await expect(refused).rejects.toThrow(NEEDED);
    await expect(refused).rejects.toThrow(RUNNER_UPDATE);
    expect(named(older.events)).toEqual([]);
    expect(named(newer.events)).toEqual([{ type: 'job', data: JOB }]);
  });

  test('Given the capabilities the API needs today, none, when a job is handed to a Runner that said none, then it is handed over', async () => {
    const { remote, events, connect, greetHaving } = linked();
    connect();
    await greetHaving([]);

    void remote.run(DORA, JOB, recorder().report);
    await handedOver();

    expect(named(events)).toEqual([{ type: 'job', data: JOB }]);
  });

  test('Given a run the Runner holds, when it is cancelled, then a cancel is written on the stream', async () => {
    const { remote, events, connect, greet } = linked();
    connect();
    await greet();
    void remote.run(DORA, JOB, recorder().report);
    await handedOver();
    await Promise.resolve();

    await expect(remote.cancel(DORA, 'run-1')).resolves.toBe(true);
    await expect(remote.cancel(DORA, 'run-9')).resolves.toBe(false);
    expect(named(events).slice(1)).toEqual([
      { type: 'cancel', data: { runId: 'run-1' } },
      { type: 'cancel', data: { runId: 'run-9' } },
    ]);
  });

  test('Given a report of a run the API does not follow, when it arrives, then it is refused', async () => {
    const { controller } = linked();

    await expect(
      controller.logs(RUNNER_OF[DORA.memberId], 'run-9', {
        lines: [{ seq: 1, kind: 'text', message: 'x' }],
      }),
    ).rejects.toThrow('The API follows no run run-9');
  });

  test('Given a job the Runner does not take in time, when the time is up, then the run is refused and a cancel is written', async () => {
    vi.useFakeTimers();
    const { remote, events, connect, greet } = linked();
    connect();
    await greet();

    const outcome = remote.run(DORA, JOB, recorder().report);
    await handedOver();
    const refused = expect(outcome).rejects.toMatchObject({ code: 'JOB_NOT_TAKEN' });
    await vi.advanceTimersByTimeAsync(JOB_ACCEPT_TIMEOUT_MS);

    await refused;
    expect(named(events).at(-1)).toEqual({ type: 'cancel', data: { runId: 'run-1' } });
  });

  test('Given an open stream, when nothing happens, then a keep-alive comment is written every few seconds', async () => {
    vi.useFakeTimers();
    const { events, connect } = linked();
    connect();

    await vi.advanceTimersByTimeAsync(RUNNER_KEEPALIVE_MS * 2);

    expect(events).toEqual([{ comment: 'keepalive' }, { comment: 'keepalive' }]);
  });
});

// A Runner that said hello and holds run-1, which has started its session.
const holding = async () => {
  const link = linked();
  const stream = link.connect();
  await link.greet();
  const recorded = recorder();
  const outcome = link.remote.run(DORA, JOB, recorded.report);
  await handedOver();
  link.controller.accepted(link.runner, 'run-1');
  link.controller.init(link.runner, 'run-1', {
    type: 'init',
    sessionId: 'session-1',
    mcpServers: [],
  });
  return { ...link, stream, outcome, ...recorded };
};

describe('RemoteRunner: a stream that closes while the API lives', () => {
  test('Given a Runner holding a run, when its stream closes, then the run is not ended before the tolerance period, it is unattended, and no job can be handed over', async () => {
    vi.useFakeTimers();
    const { remote, stream, outcome, unattended } = await holding();

    stream.unsubscribe();
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS - 1);

    expect(await settled(outcome)).toBe(false);
    expect(unattended).toEqual([RUNNER_DISCONNECTED]);
    await expect(remote.waitOf(DORA)).resolves.toEqual(offlineWait(DORA));
    await expect(
      remote.run(DORA, { ...JOB, runId: 'run-2' }, recorder().report),
    ).rejects.toMatchObject({
      code: 'RUNNER_NOT_RUNNING',
    });
  });

  test('Given a Runner that does not come back, when the tolerance period ends, then the run ends interrupted once, with the conversation it had', async () => {
    vi.useFakeTimers();
    const { controller, stream, outcome } = await holding();

    stream.unsubscribe();
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS);

    await expect(outcome).resolves.toEqual({
      result: null,
      failure: RUN_ENDINGS.runnerStopped,
      failureKind: 'interrupted',
      sessionId: 'session-1',
      sandbox: null,
      refusedFolders: [],
    });
    await expect(
      controller.logs(RUNNER_OF[DORA.memberId], 'run-1', {
        lines: [{ seq: 9, kind: 'text', message: 'x' }],
      }),
    ).rejects.toThrow('The API follows no run run-1');
  });

  test('Given a Runner back within the tolerance period, when its hello reports the run, then the run is taken up: its late lines and its result reach the same dispatch, and the listener is not handed it', async () => {
    vi.useFakeTimers();
    const {
      remote,
      controller,
      stream,
      outcome,
      lines,
      unattended,
      arrivals,
      events,
      connect,
      greet,
    } = await holding();
    stream.unsubscribe();
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS / 2);

    connect();
    await greet([{ runId: 'run-1', runToken: TOKEN }]);
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS);
    await controller.logs(RUNNER_OF[DORA.memberId], 'run-1', {
      lines: [{ seq: 5, kind: 'text', message: 'while away' }],
    });
    controller.result(RUNNER_OF[DORA.memberId], 'run-1', {
      ended: 'finished',
      result: null,
      failureKind: null,
      failure: null,
      sessionId: 's-1',
      sandbox: null,
      refusedFolders: [],
    });

    await expect(outcome).resolves.toEqual({
      result: null,
      failure: null,
      failureKind: null,
      sessionId: 's-1',
      sandbox: null,
      refusedFolders: [],
    });
    expect(lines.map((line) => line.message)).toEqual(['while away']);
    expect(unattended).toEqual([RUNNER_DISCONNECTED, null]);
    expect(arrivals).toEqual([
      { userId: userOfMember(DORA), owners: [DORA], runs: [] },
      { userId: userOfMember(DORA), owners: [DORA], runs: [] },
    ]);
    expect(named(events).filter((event) => event.type === 'cancel')).toEqual([]);
    await expect(remote.waitOf(DORA)).resolves.toBeNull();
  });

  test('Given a Runner back within the tolerance period, when its hello does not report the run, then the run ends interrupted at once', async () => {
    const { stream, outcome, connect, greet } = await holding();
    stream.unsubscribe();

    connect();
    await greet([]);

    await expect(outcome).resolves.toEqual({
      result: null,
      failure: RUN_ENDINGS.runnerStopped,
      failureKind: 'interrupted',
      sessionId: 'session-1',
      sandbox: null,
      refusedFolders: [],
    });
  });

  test('Given a run whose Runner is away, when it is cancelled, then it ends cancelled at once, and the Runner is told to stop it when its hello reports it', async () => {
    const { remote, stream, outcome, arrivals, events, connect, greet } = await holding();
    stream.unsubscribe();

    await expect(remote.cancel(DORA, 'run-1')).resolves.toBe(true);
    await expect(outcome).resolves.toMatchObject({ failure: RUN_ENDINGS.cancelled });
    expect(named(events).filter((event) => event.type === 'cancel')).toEqual([]);

    connect();
    await greet([{ runId: 'run-1', runToken: TOKEN }]);
    expect(named(events).at(-1)).toEqual({ type: 'cancel', data: { runId: 'run-1' } });
    expect(arrivals.at(-1)).toEqual({ userId: userOfMember(DORA), owners: [DORA], runs: [] });
  });

  test('Given a run whose Runner opened its stream again but has not said hello, when it is cancelled, then it ends cancelled at once and nothing is written on that stream (D194: a stream open hears no cancel)', async () => {
    const { remote, stream, outcome, events, connect } = await holding();
    stream.unsubscribe();
    connect();
    const written = named(events).length;

    await expect(remote.cancel(DORA, 'run-1')).resolves.toBe(true);
    await expect(outcome).resolves.toMatchObject({ failure: RUN_ENDINGS.cancelled });
    expect(named(events).slice(written)).toEqual([]);
  });

  test('Given a Runner whose hello is received but not yet handled, when a run of its person is cancelled, then the cancel is written on its stream at once, though it is not connected yet (D194: a stream greeted hears a cancel)', async () => {
    const { remote, presence, events, connect, greet } = linked();
    connect();
    remote.onConnect(() => new Promise<void>(() => undefined));
    void greet();
    await handedOver();

    expect(presence.isConnected(userOfMember(DORA))).toBe(false);
    await expect(remote.cancel(DORA, 'run-7')).resolves.toBe(false);
    expect(named(events)).toEqual([{ type: 'cancel', data: { runId: 'run-7' } }]);
  });

  test('Given a run ended by the tolerance period, when the Runner comes back reporting it, then it is told to stop it', async () => {
    vi.useFakeTimers();
    const { stream, events, connect, greet, arrivals } = await holding();
    stream.unsubscribe();
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS);

    connect();
    await greet([{ runId: 'run-1', runToken: TOKEN }]);

    expect(named(events).at(-1)).toEqual({ type: 'cancel', data: { runId: 'run-1' } });
    expect(arrivals.at(-1)).toEqual({ userId: userOfMember(DORA), owners: [DORA], runs: [] });
  });

  test('Given a Runner that connects again and drops before its hello, when its second stream closes, then the tolerance period is not started again', async () => {
    vi.useFakeTimers();
    const { stream, outcome, connect, unattended } = await holding();
    stream.unsubscribe();
    await vi.advanceTimersByTimeAsync(RUNNER_RECONNECT_TOLERANCE_MS - 1_000);

    connect().unsubscribe();
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(outcome).resolves.toMatchObject({ failure: RUN_ENDINGS.runnerStopped });
    expect(unattended).toEqual([RUNNER_DISCONNECTED]);
  });
});

describe('RemoteRunner: restarts', () => {
  test('Given a Runner that reports the runs it holds, when it says hello, then the listener receives them before the hello is answered, and a run followed again gets its result', async () => {
    const { remote, controller, arrivals, connect, greet } = linked();
    connect();

    await greet([{ runId: 'run-1', runToken: TOKEN }]);
    const { report, lines } = recorder();
    const outcome = remote.resume(DORA, 'run-1', report);
    await controller.logs(RUNNER_OF[DORA.memberId], 'run-1', {
      lines: [{ seq: 7, kind: 'text', message: 'after the restart' }],
    });
    controller.result(RUNNER_OF[DORA.memberId], 'run-1', {
      ended: 'finished',
      result: null,
      failureKind: null,
      failure: null,
      sessionId: null,
      sandbox: null,
      refusedFolders: [],
    });

    expect(arrivals).toEqual([
      {
        userId: userOfMember(DORA),
        owners: [DORA],
        runs: [{ runId: 'run-1', runToken: TOKEN }],
      },
    ]);
    expect(lines.map((line) => line.seq)).toEqual([7]);
    await expect(outcome).resolves.toEqual({
      result: null,
      failure: null,
      failureKind: null,
      sessionId: null,
      sandbox: null,
      refusedFolders: [],
    });
  });

  test("Given a person's settings, when their Runner asks for its configuration, then it gets that person's repositories folder, the folders of their projects a listing looks at (D179) and harness paths (D56)", async () => {
    await expect(linked().controller.configuration(RUNNER_OF[BEA.memberId])).resolves.toEqual({
      repositoriesFolder: `/Users/${userOfMember(BEA)}/repos`,
      projectPaths: ['/Users/member-bea/repos/checkout'],
      harnesses: [{ key: 'claude', binaryPath: null, authMode: 'account' }],
    });
  });

  test('Given a person in two tenants, when their Runner asks for its configuration, then it gets the folders of the projects of each membership of theirs and the harnesses checked over both (D179)', async () => {
    const beaAlone: OwnerRef = { tenantId: 'own-bea', memberId: 'member-bea-alone' };
    const asked: (readonly OwnerRef[])[] = [];
    const { configuration } = remoteRunnerOver({
      owners: runnerOwnersOver([
        { owner: BEA, userId: userOfMember(BEA) },
        { owner: beaAlone, userId: userOfMember(BEA) },
      ]),
      settings: {
        reposRootOf: () => Promise.resolve('/Users/bea/repos'),
      } as unknown as SettingsService,
      projects: {
        placedPathsOf: (owner: OwnerRef) => Promise.resolve([`/Users/bea/repos/${owner.memberId}`]),
      } as unknown as ProjectsService,
      harnesses: {
        configuredBinaries: (_userId: string, owners: readonly OwnerRef[]) => {
          asked.push(owners);
          return Promise.resolve([{ key: 'claude', binaryPath: null, authMode: 'account' }]);
        },
      } as unknown as HarnessesService,
      runners: {
        revocations: new Subject<string>(),
        changes: new Subject<string>(),
      } as unknown as RunnersService,
      streams: runnerStreamsOver(),
    });

    await expect(configuration.of(RUNNER_OF[BEA.memberId])).resolves.toEqual({
      repositoriesFolder: '/Users/bea/repos',
      projectPaths: ['/Users/bea/repos/member-bea', '/Users/bea/repos/member-bea-alone'],
      harnesses: [{ key: 'claude', binaryPath: null, authMode: 'account' }],
    });
    expect(asked).toEqual([[BEA, beaAlone]]);
  });

  test("Given a listing of the folder from a person's Runner, when it arrives, then it goes to the scans with that Runner, the ask it answers and the tenant that asked it", async () => {
    const { controller, scans } = linked();
    const body: RunnerScanBody = {
      scan: { outcome: 'failed', message: '/Users/member-bea/repos is not a folder' },
      askedAt: new Date('2026-10-19T10:00:00.000Z'),
      tenantId: BEA.tenantId,
    };

    await controller.scan(RUNNER_OF[BEA.memberId], body);

    expect(scans).toEqual([{ runner: RUNNER_OF[BEA.memberId], body }]);
  });
});

describe("RemoteRunner: the harnesses and the plan usage, from each member's Runner", () => {
  const report: HarnessReport = {
    key: 'claude',
    binaryPath: '/opt/claude',
    version: '2.1.295',
    ok: true,
    message: 'Ready',
    servers: [{ name: 'claude.ai Datadog', status: 'connected' }],
    checkedAt: '2026-10-10T08:00:00.000Z',
  };

  test("Given a Runner's hello, a report and a reading of the usage, when they arrive, then each is recorded for its member, the reports with the Runner's machine and the ask they answer (none for the hello), the hello's before its member's jobs are handed over", async () => {
    const { remote, controller, presence, connect, reports, usages } = linked();
    const before: boolean[] = [];
    remote.onConnect(() => {
      before.push(reports.length === 1);
      return Promise.resolve();
    });
    connect(BEA);
    const askedAt = new Date('2026-10-10T08:00:05.000Z');
    const reading: HarnessUsageReport = {
      key: 'claude',
      askedAt,
      reading: { outcome: 'error', message: 'Claude Code could not read the usage' },
    };

    await remote.hello(RUNNER_OF[BEA.memberId], { ...WIRE, harnesses: [report], runs: [] });
    await controller.harnesses(RUNNER_OF[BEA.memberId], { harnesses: [report], askedAt });
    await controller.usage(RUNNER_OF[BEA.memberId], reading);

    expect(before).toEqual([true]);
    expect(presence.isConnected(userOfMember(BEA))).toBe(true);
    expect(reports).toEqual([
      { userId: userOfMember(BEA), machine: 'ThinkPad', askedAt: null, reports: [report] },
      { userId: userOfMember(BEA), machine: 'ThinkPad', askedAt, reports: [report] },
    ]);
    expect(usages).toEqual([{ userId: userOfMember(BEA), reading }]);
  });

  test('Given a hello whose report the database does not take, when it arrives, then the hello still hands the runs over and the Runner is connected: the report is a warning, and the Runner reports again after it', async () => {
    const { remote, presence, connect, recording, arrivals } = linked();
    recording.failure = new Error('database is locked');
    connect();

    await remote.hello(RUNNER_OF[DORA.memberId], {
      ...WIRE,
      harnesses: [report],
      runs: [{ runId: 'run-1', runToken: TOKEN }],
    });

    expect(presence.isConnected(userOfMember(DORA))).toBe(true);
    expect(arrivals).toEqual([
      {
        userId: userOfMember(DORA),
        owners: [DORA],
        runs: [{ runId: 'run-1', runToken: TOKEN }],
      },
    ]);
  });

  test('Given a stream that closes while its hello is handed to the listener, when the hello ends, then its Runner is not connected: nothing would hear what it is asked', async () => {
    const { remote, presence, connect } = linked();
    const stream = connect();
    remote.onConnect(() => {
      stream.unsubscribe();
      return Promise.resolve();
    });

    await remote.hello(RUNNER_OF[DORA.memberId], { ...WIRE, harnesses: [], runs: [] });

    expect(presence.isConnected(userOfMember(DORA))).toBe(false);
    await expect(presence.ask(DORA, 'check')).rejects.toMatchObject({
      code: 'RUNNER_OFFLINE',
    });
  });

  test("Given Check, Refresh and Scan, when the member's Runner said hello, then a check, a usage and a scan event are written on its stream only, with when the API asked; one that is not connected is refused RUNNER_OFFLINE, and a change asked while it has not said hello writes nothing and awaits nothing", async () => {
    const { presence, connect, greet, eventsOf } = linked();
    connect();
    await greet();
    connect(BEA);

    const check = await presence.ask(DORA, 'check');
    const usage = await presence.ask(DORA, 'usage');
    const scan = await presence.ask(DORA, 'scan');
    const change = await presence.askIfConnected(BEA, 'check');

    expect(named(eventsOf[DORA.memberId])).toEqual([
      { type: 'check', data: { askedAt: check.toISOString(), tenantId: DORA.tenantId } },
      { type: 'usage', data: { askedAt: usage.toISOString(), tenantId: DORA.tenantId } },
      { type: 'scan', data: { askedAt: scan.toISOString(), tenantId: DORA.tenantId } },
    ]);
    expect(named(eventsOf[BEA.memberId])).toEqual([]);
    expect(change).toBeNull();
    await expect(presence.ask(BEA, 'check')).rejects.toMatchObject({ code: 'RUNNER_OFFLINE' });
  });
});

describe('The job, as the Runner parses it from the stream', () => {
  test.each([
    ['the code host’s hosts', ['bitbucket.org', '*.bitbucket.org'], true],
    ['every host', ['*'], false],
    ['an option of a sandbox', ['--allow-all'], false],
    ['a path', ['../etc'], false],
  ])(
    'Given a job naming %s its commands never reach, when it is parsed, then it is taken only when they are hosts (D87)',
    (_, unreachableHosts, taken) => {
      expect(runJobSchema.safeParse({ ...JOB, unreachableHosts }).success).toBe(taken);
    },
  );
});
