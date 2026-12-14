import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { type Observable, Subscription } from 'rxjs';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import { HarnessesService } from '../../harnesses/harnesses.service';
import type { HarnessReport } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type {
  PairedRunnerRef,
  RunnerStreamEvent,
  RunnerWait,
} from '../../runners/runners.interface';
import { RunnerStreamsService } from '../../runners/runner-streams.service';
import type { RunnerLinkPhase } from '../../runners/runners.types';
import { RunnerOwnersService } from '../../runners/runner-owners.service';
import { RunnersService } from '../../runners/runners.service';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { Runner } from '../runner.port';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { RUNNER_GRACE_MS } from '../runs.constants';
import type { RunFollowing, RunnerArrival } from '../runs.interface';
import type { RunJob, RunnerResult } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunnerChangeListener, RunnerConnectListener } from '../runs.types';
import { HelloRunsUtils } from './utils/hello-runs.utils';
import { JOB_ACCEPT_TIMEOUT_MS } from './remote-runner.constants';
import {
  RUNNER_EVENTS,
  RUNNER_RECONNECT_TOLERANCE_MS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { JobNotTaken, RunnerNotRunning } from './remote-runner.errors';
import type { RunnerHelloBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { RunFollowersService } from './run-followers.service';
import { RunnerCapabilitiesUtils } from './utils/runner-capabilities.utils';

// The people's Runners as the API sees them: each a process of its own (src/runner/main.ts), paired
// to one person (D54, D175), connected over GET /api/runner/events, running the jobs of every
// tenant of theirs. A job is pushed on the stream of its owner's person only (RunnerStreamsService),
// and its outcome arrives as a POST from that Runner only (D55, RunFollowersService); the promise
// run() answers resolves then. One stream per person. When a person's stream closes, the runs their
// Runner held wait RUNNER_RECONNECT_TOLERANCE_MS for it: its next hello takes up the ones it reports
// and ends the others, and the end of the period ends them all. When the API restarts, a Runner's
// hello hands the runs it still holds to the listener, and resume() follows them again. A person
// whose Runner is revoked, or replaced by a new pairing, has their stream closed and the runs it held
// ended at once.
@Injectable()
export class RemoteRunner extends Runner implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('RemoteRunner');
  private listener: RunnerConnectListener = () => Promise.resolve();
  private changed: RunnerChangeListener = () => undefined;
  private readonly subscriptions = new Subscription();

  // A Runner whose stream said hello is told to stop the run now; one with no stream, or whose stream
  // has not said hello, is told when it is back, and the run ends cancelled here at once (D194).
  private readonly cancels: Record<RunnerLinkPhase, (userId: string, runId: string) => boolean> = {
    none: (userId, runId) => this.stopWhenBack(userId, runId),
    open: (userId, runId) => this.stopWhenBack(userId, runId),
    greeted: (userId, runId) => this.stopOnRunner(userId, runId),
    arrived: (userId, runId) => this.stopOnRunner(userId, runId),
  };

  constructor(
    private readonly streams: RunnerStreamsService,
    private readonly followers: RunFollowersService,
    private readonly harnesses: HarnessesService,
    private readonly helloRuns: HelloRunsUtils,
    private readonly runners: RunnersService,
    private readonly owners: RunnerOwnersService,
    private readonly errors: ErrorUtils,
    private readonly capabilities: RunnerCapabilitiesUtils,
  ) {
    super();
  }

  onModuleInit(): void {
    this.subscriptions.add(this.runners.revocations.subscribe((userId) => this.revoked(userId)));
    this.subscriptions.add(
      this.runners.changes.subscribe((userId) => void this.changedOwnersOf(userId)),
    );
  }

  onModuleDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  waitOf(owner: OwnerRef): Promise<RunnerWait | null> {
    return this.runners.waitOf(owner);
  }

  waitAtStart(owner: OwnerRef): Promise<number> {
    return this.runners.waitAtStart(owner, {
      graceMs: RUNNER_GRACE_MS,
      toleranceMs: RUNNER_RECONNECT_TOLERANCE_MS,
    });
  }

  onConnect(listener: RunnerConnectListener): void {
    this.listener = listener;
  }

  onChange(listener: RunnerChangeListener): void {
    this.changed = listener;
  }

  async run(owner: OwnerRef, job: RunJob, report: RunFollowing): Promise<RunnerResult> {
    const userId = await this.owners.userOf(owner);
    const stream = assertFound(this.streams.greetedStreamOf(userId), () => new RunnerNotRunning());
    assertNoRefusal(this.capabilities.refusalOf(job, stream.capabilities));
    const timer = setTimeout(() => this.notTaken(userId, job.runId), JOB_ACCEPT_TIMEOUT_MS).unref();
    const outcome = this.followers.follow(userId, job.runId, report, timer);
    stream.push({ type: RUNNER_EVENTS.job, data: job });
    return outcome;
  }

  // Followed at once, before any await (RunDispatchService.resume): the person of a run its Runner's
  // hello reported is known by then, read by that hello; any other is read first.
  resume(owner: OwnerRef, runId: string, report: RunFollowing): Promise<RunnerResult> {
    const known = this.owners.knownUserOf(owner);
    return known === null
      ? this.owners
          .userOf(owner)
          .then((userId) => this.followers.follow(userId, runId, report, null))
      : this.followers.follow(known, runId, report, null);
  }

  // The run's Runner is the one that holds it, when this process follows it; else its owner's
  // person's.
  async cancel(owner: OwnerRef, runId: string): Promise<boolean> {
    const userId = this.followers.userOf(runId) ?? (await this.owners.userOf(owner));
    return this.cancels[this.streams.phaseOf(userId)](userId, runId);
  }

  stopReported(arrival: RunnerArrival, runId: string): void {
    this.stopOnRunner(arrival.userId, runId);
  }

  // GET /api/runner/events: the stream of a person's Runner. When it closes, the runs it held wait
  // for their Runner, and why each of their members' runs wait is read again.
  open(runner: PairedRunnerRef): Observable<RunnerStreamEvent> {
    return this.streams.open(runner, (userId) => {
      this.followers.awaitRunner(userId);
      void this.changedOwnersOf(userId);
    });
  }

  // POST /api/runner/hello: the Runner is ready, and hands over the runs it still holds before it
  // sends anything of them. Of its person's runs that waited for it, the ones it reports are taken up
  // again and the others end; the ones this process ended meanwhile it is told to stop; the rest are
  // unknown here (the API restarted), for the listener, which keeps only its person's members'. Its
  // report of the harnesses is recorded before the listener, so that the sessions prepared next read
  // it; one the database does not take is a warning, never a failed hello — the Runner reports
  // again right after it. Its member's jobs are handed over once the listener is done, unless the
  // stream closed meanwhile: a Runner whose stream is gone is not connected. Its person's jobs are those
  // of every tenant of theirs.
  // A Runner's channel older than the API accepts is refused first (RUNNER_TOO_OLD): nothing of its
  // hello is taken, its stream not held. Its capabilities go with its stream: a job needing one it
  // lacks is refused before it is handed over (D137).
  async hello(
    runner: PairedRunnerRef,
    { harnesses, runs, version, protocolVersion, capabilities }: RunnerHelloBody,
  ): Promise<void> {
    await this.runners.greet(runner, { version, protocolVersion, capabilities });
    const { userId } = runner;
    const stream = this.streams.greet(runner, capabilities);
    this.followers.stopWaiting(userId);
    const released = this.followers.releasedOf(userId);
    const { lost, takenUp, stopped, unknown } = this.helloRuns.sort({
      reported: runs,
      followed: new Set(this.followers.followedOf(userId)),
      released,
    });
    lost.forEach((runId) =>
      this.followers.release(userId, runId, {
        message: RUN_ENDINGS.runnerStopped,
        kind: 'interrupted',
      }),
    );
    takenUp.forEach((runId) => this.followers.attended(runner, runId));
    stopped.forEach((runId) => this.stopOnRunner(userId, runId));
    this.followers.forget(released);
    this.logger.log(
      `The Runner of person ${userId} connected (${version ?? 'a version before 8f-1'}, wire ${protocolVersion}; ${this.describe(harnesses)}), holding ${runs.length} run(s): ${takenUp.length} taken up again, ${lost.length} it no longer holds ended, ${stopped.length} told to stop`,
    );
    const owners = await this.owners.ownersOf(userId);
    await this.recordHello(runner, harnesses);
    await this.listener({ userId, owners, runs: unknown });
    this.streams.arrived(runner, stream);
  }

  // The person's Runner was revoked, or replaced by a new pairing: the runs it held end now, and
  // its stream closes; at its next request it is refused RUNNER_REVOKED and stops them.
  private revoked(userId: string): void {
    const stream = this.streams.drop(userId);
    const held = this.followers.followedOf(userId);
    held.forEach((runId) =>
      this.followers.release(userId, runId, {
        message: RUN_ENDINGS.runnerRevoked,
        kind: 'interrupted',
      }),
    );
    stream?.end();
    this.followers.stopWaiting(userId);
    this.logger.log(`The Runner of person ${userId} was revoked: ${held.length} run(s) ended`);
  }

  // What made the runs of each member of the person wait may have changed (D150): told for each.
  private async changedOwnersOf(userId: string): Promise<void> {
    try {
      (await this.owners.ownersOf(userId)).forEach((owner) => this.changed(owner));
    } catch (error) {
      this.logger.warn(
        `Could not read the members of person ${userId}: ${this.errors.messageOf(error)}`,
      );
    }
  }

  // The hello's report answers no ask: it is the Runner's last one, recorded only when newer.
  private async recordHello(runner: PairedRunnerRef, reports: HarnessReport[]): Promise<void> {
    try {
      await this.harnesses.recordReports(runner.userId, {
        reports,
        askedAt: null,
        machine: runner.name,
      });
    } catch (error) {
      this.logger.warn(
        `Could not record the harnesses of person ${runner.userId}'s Runner: ${this.errors.messageOf(error)}`,
      );
    }
  }

  private stopOnRunner(userId: string, runId: string): boolean {
    this.streams.push(userId, { type: RUNNER_EVENTS.cancel, data: { runId } });
    return this.followers.has(runId);
  }

  private stopWhenBack(userId: string, runId: string): boolean {
    const followed = this.followers.has(runId);
    this.followers.release(userId, runId, {
      message: RUN_ENDINGS.cancelled,
      kind: 'cancelled',
    });
    return followed;
  }

  // A job the Runner did not take in time: its run is no longer followed, and the Runner is told to
  // stop it.
  private notTaken(userId: string, runId: string): void {
    this.followers.reject(runId, new JobNotTaken());
    this.cancels[this.streams.phaseOf(userId)](userId, runId);
  }

  private describe(harnesses: readonly HarnessReport[]): string {
    return (
      harnesses.map(({ key, ok }) => `${key}: ${ok ? 'ready' : 'not ready'}`).join(', ') ||
      'no harness'
    );
  }
}
