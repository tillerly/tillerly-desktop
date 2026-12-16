import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { BehaviorSubject } from 'rxjs';
import { ErrorUtils } from '../common/utils/error.utils';
import type { ReportedRun } from '../protocol/runs/runs.interface';
import {
  RUNNER_PROTOCOL_VERSION,
  RUNNER_SILENCE_MS,
} from '../protocol/runs/remote-runner/remote-runner.constants';
import { RUNNER_CAPABILITIES } from './connection.constants';
import { RunnerExitService } from '../common/runner-exit.service';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { PauseUtils } from '../common/utils/pause.utils';
import type { ControlPlaneEvent } from '../control-plane/control-plane.interface';
import { ControlPlane } from '../control-plane/control-plane.port';
import { ApiRefused } from '../control-plane/control-plane.errors';
import { RunnerOutboxService } from '../control-plane/outbox/runner-outbox.service';
import { RunnerPairingService } from '../control-plane/pairing/runner-pairing.service';
import { RunnerCredentialsUtils } from '../control-plane/utils/runner-credentials.utils';
import { RunnerHarnessesService } from '../harnesses/runner-harnesses.service';
import { RunnerScanService } from '../projects/runner-scan.service';
import { RunnerWorktreesService } from '../worktrees/runner-worktrees.service';
import { HeldRunsService } from './held-runs.service';
import { RunnerEventsService } from './runner-events.service';
import { ReconnectUtils } from './utils/reconnect.utils';
import { FORGOTTEN_BECAUSE, ON_ATTEMPT, ON_FAILURE } from './connection.constants';
import type { ConnectionState } from './connection.types';
import { RUNNER_REFUSALS, RUNNER_UPDATE } from '../protocol/runners/runners.constants';

// The Runner process's connection to the control plane it paired with: it opens the stream of
// events, says hello (its last report of the harnesses it finds, the runs it still holds with their
// run tokens), then checks its harnesses and reads the plan usage again — what its member changed
// while it was away — and hands every event to RunnerEventsService; the runs it takes are held by
// HeldRunsService, their reports sent through the outbox. When the stream ends — the API went away,
// or the stream dropped — the jobs go on, their reports wait, and the Runner connects again: after
// 0.5 s, 1 s, 2 s, then every 3 s. The API waits RUNNER_RECONNECT_TOLERANCE_MS for its hello before it
// ends the runs it followed here. Not paired yet, it asks to be paired first (RunnerPairingService,
// D75); told it was revoked, or that its token is no Runner's — the key of the API's hashes changed
// (D95), or its rows are gone —, it stops its sessions, forgets its credentials and asks again;
// started by its service, it ends instead (RunnerPairingService).
@Injectable()
export class RunnerConnectionService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Runner');
  private abort: AbortController | null = null;
  private stopped = false;
  // Whether the last attempt reached the API: an outage is logged once.
  private reachable = true;
  // From the answer to its hello until its stream ends: the API holds this Runner's stream, and no
  // other Runner's.
  private connected = false;
  // Where the connection is, for the Runner app (D157): each change, the current one first.
  readonly state = new BehaviorSubject<ConnectionState>('connecting');

  // What a refusal of the API makes the Runner do, by its code; any other is waited out.
  private readonly refusals: Readonly<Record<string, () => Promise<void>>> = {
    [RUNNER_REFUSALS.revoked]: () => this.forget(FORGOTTEN_BECAUSE.revoked),
    [RUNNER_REFUSALS.notPaired]: () => this.forget(FORGOTTEN_BECAUSE.notPaired),
    [RUNNER_REFUSALS.tooOld]: () => this.tooOld(),
  };

  constructor(
    private readonly api: ControlPlane,
    private readonly credentials: RunnerCredentialsUtils,
    private readonly held: HeldRunsService,
    private readonly events: RunnerEventsService,
    private readonly outbox: RunnerOutboxService,
    private readonly harnesses: RunnerHarnessesService,
    private readonly scans: RunnerScanService,
    private readonly worktrees: RunnerWorktreesService,
    private readonly reconnect: ReconnectUtils,
    private readonly pause: PauseUtils,
    private readonly errors: ErrorUtils,
    private readonly pairing: RunnerPairingService,
    private readonly exit: RunnerExitService,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  // What the last Runner process left — its finished runs whose result the API had not taken — is
  // held again and reported first, then the connection opens.
  onApplicationBootstrap(): void {
    this.held.restore();
    void this.connectAgainAndAgain();
  }

  // Ctrl+C, or a restart: nothing more is sent, the journal is written as it is, and the stream
  // closes; LocalRunner then stops their process groups. The API ends the runs held here when the
  // tolerance period ends with no Runner back, or at once when a new Runner process says hello
  // without them — it holds again only those whose result the journal kept.
  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    this.outbox.goOffline();
    this.abort?.abort();
    await this.held.close();
  }

  // Whether the API holds this Runner's stream now: one Runner at a time is admitted.
  isConnected(): boolean {
    return this.connected;
  }

  // The runs held now, for a test to read.
  heldRuns(): ReportedRun[] {
    return this.held.runs();
  }

  private async connectAgainAndAgain(): Promise<void> {
    let failures = 0;
    while (!this.stopped) {
      await this.pairing.untilPaired(() => this.stopped);
      failures = (await this.session()) ? 0 : failures + 1;
      await this.pause.for(this.reconnect.delayAfter(failures));
    }
  }

  // One connection: the stream, the hello, then the events until the stream ends. Whether the hello
  // was answered.
  private async session(): Promise<boolean> {
    const abort = new AbortController();
    this.abort = abort;
    let greeted = false;
    this.move(ON_ATTEMPT);
    try {
      const events = await this.api.events(abort.signal);
      await this.api.hello({
        harnesses: await this.harnesses.latest(),
        runs: this.held.runs(),
        protocolVersion: RUNNER_PROTOCOL_VERSION,
        version: this.config.version,
        capabilities: Array.from(RUNNER_CAPABILITIES),
      });
      greeted = true;
      this.connected = true;
      this.state.next('online');
      this.logger.log(`Connected to ${this.api.where()}, holding ${this.held.count()} run(s)`);
      this.reachable = true;
      this.outbox.goOnline();
      // The hello carried the last report: what changed while the Runner was away is checked now, and
      // the API, which keeps the usage in memory, reads it again (a restarted one has none).
      void this.harnesses.sendReport();
      void this.harnesses.sendUsage();
      // The API keeps the worktrees in memory too: a restarted one has none.
      void this.worktrees.send();
      await this.read(events, abort);
      this.logger.warn('The API closed the stream: connecting again');
    } catch (error) {
      await this.refused(error);
      this.move(ON_FAILURE);
      this.unreachable(error);
    } finally {
      this.connected = false;
      this.outbox.goOffline();
      abort.abort();
    }
    return greeted;
  }

  private async read(
    events: AsyncIterable<ControlPlaneEvent[]>,
    abort: AbortController,
  ): Promise<void> {
    // The API writes at least a keep-alive every RUNNER_KEEPALIVE_MS: silence means it is gone.
    let silence = setTimeout(() => abort.abort(), RUNNER_SILENCE_MS);
    try {
      for await (const delivered of events) {
        clearTimeout(silence);
        silence = setTimeout(() => abort.abort(), RUNNER_SILENCE_MS);
        delivered.forEach((event) => this.events.onEvent(event));
      }
    } finally {
      clearTimeout(silence);
    }
  }

  private move(to: Readonly<Record<ConnectionState, ConnectionState>>): void {
    this.state.next(to[this.state.value]);
  }

  private unreachable(error: unknown): void {
    if (this.reachable && !this.stopped) {
      this.logger.warn(
        `Cannot connect to ${this.api.where()} (${this.errors.messageOf(error)}): trying again`,
      );
    }
    this.reachable = false;
  }

  private async refused(error: unknown): Promise<void> {
    const code = error instanceof ApiRefused ? error.refusalCode : null;
    await this.refusals[code ?? '']?.();
  }

  // Its wire older than the control plane accepts (D117): trying again would be refused every 3 s,
  // so it says how to update itself and ends — with 0, which its service does not start again. Its
  // pairing and its credentials stay: the Runner updated is the same Runner.
  private tooOld(): Promise<void> {
    this.stopped = true;
    this.reachable = false;
    this.exit.request(
      `Tillerly on this machine (${this.config.version}) is too old for ${this.api.where()}: ${RUNNER_UPDATE}`,
    );
    return Promise.resolve();
  }

  // Revoked, replaced by a new pairing of its member, or holding a token the API no longer
  // knows: its sessions stop — revoked, the control plane ended them already; not known, it ends them
  // when its tolerance passes, as it ends the runs of a Runner gone —, its credentials go, so that it
  // asks to be paired again (or, started by its service, ends) instead of being refused every 3 s, and so does what it checked for its
  // member, which the next member's hello must not carry.
  private async forget(because: string): Promise<void> {
    this.logger.warn(
      `This Runner ${because}: its ${this.held.count()} session(s) are stopped, and its credentials forgotten`,
    );
    this.state.next('revoked');
    this.held.cancelAll();
    this.harnesses.forget();
    this.scans.forget();
    this.worktrees.forget();
    await this.credentials.remove();
    // The refusal was said: it is not an outage to report.
    this.reachable = false;
  }
}
