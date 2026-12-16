import { Injectable, Logger } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import type { PairedRunnerRef } from '../../runners/runners.interface';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { RUNNER_DISCONNECTED } from '../runs.constants';
import type { RunFollowing } from '../runs.interface';
import type { RunFailure, RunnerResult } from '@tillerly/runner/protocol/runs/runs.interface';
import type { InitEvent } from '@tillerly/runner/protocol/runs/runs.types';
import { RUNNER_RECONNECT_TOLERANCE_MS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { JobNotStarted, RunnerRunUnknown } from './remote-runner.errors';
import type { Follower } from './remote-runner.interface';
import type {
  RunnerLogsBody,
  RunnerResultBody,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// The runs the people's Runners hold that this process follows: where each one's reports go (POST
// /api/runner/runs/:id/…, from the Runner of its member's person only), how its outcome is
// answered, and the runs this process ended while their Runner was away. When a person's stream
// closes, the runs it held — of every tenant of theirs — wait RUNNER_RECONNECT_TOLERANCE_MS for it,
// unattended; the end of the period ends them. Everything is by person: the user whose Runner it is.
@Injectable()
export class RunFollowersService {
  private readonly logger = new Logger('RunFollowersService');
  // The runs the Runners hold that this process follows: where their reports go.
  private readonly followers = new Map<string, Follower>();
  // The runs this process ended while their person's Runner was not there to hear it (cancelled, or
  // the tolerance ended), and that person: the Runner is told to stop them when its hello reports
  // them.
  private readonly released = new Map<string, string>();
  // While a person's Runner is away with runs followed: the end of their tolerance period.
  private readonly tolerances = new Map<string, NodeJS.Timeout>();

  // A run the Runner of its member's person holds, or is handed: its outcome, when the Runner reports
  // it.
  follow(
    userId: string,
    runId: string,
    report: RunFollowing,
    acceptTimer: NodeJS.Timeout | null,
  ): Promise<RunnerResult> {
    return new Promise((resolve, reject) => {
      this.followers.set(runId, { userId, report, resolve, reject, acceptTimer, sessionId: null });
    });
  }

  has(runId: string): boolean {
    return this.followers.has(runId);
  }

  // The person whose Runner holds the run, while this process follows it.
  userOf(runId: string): string | null {
    return this.followers.get(runId)?.userId ?? null;
  }

  // Whether this person's Runner holds the run, followed here: a run token of a run it does not hold
  // is no token of its (D94).
  holds(userId: string, runId: string): boolean {
    return this.userOf(runId) === userId;
  }

  followedOf(userId: string): string[] {
    return Array.from(this.followers)
      .filter(([, follower]) => follower.userId === userId)
      .map(([runId]) => runId);
  }

  releasedOf(userId: string): Set<string> {
    return new Set(
      Array.from(this.released)
        .filter(([, of]) => of === userId)
        .map(([runId]) => runId),
    );
  }

  // The person's Runner was told of these runs this process ended: nothing more to tell it.
  forget(released: Iterable<string>): void {
    Array.from(released).forEach((runId) => this.released.delete(runId));
  }

  // The run ends here, with the conversation of its init if one came, and its person's Runner is
  // told to stop it if it reports it.
  release(userId: string, runId: string, failure: RunFailure): void {
    const follower = this.followers.get(runId);
    this.followers.delete(runId);
    this.released.set(runId, userId);
    clearTimeout(follower?.acceptTimer ?? undefined);
    follower?.resolve({
      result: null,
      failure: failure.message,
      failureKind: failure.kind,
      sessionId: follower.sessionId,
      sandbox: null,
      refusedFolders: [],
    });
  }

  // The job was not taken: the run is no longer followed, and its dispatch hears why.
  reject(runId: string, error: Error): void {
    const follower = this.followers.get(runId);
    this.followers.delete(runId);
    follower?.reject(error);
  }

  // Its Runner is back and holds it: the run is attended again.
  attended(runner: PairedRunnerRef, runId: string): void {
    this.followerOf(runner, runId).report.unattended(null);
  }

  // A report that writes nothing here, but of a run its person's Runner holds: a Permission
  // request (D154), refused as the other reports are.
  assertHeldBy(runner: PairedRunnerRef, runId: string): void {
    this.followerOf(runner, runId);
  }

  accepted(runner: PairedRunnerRef, runId: string): void {
    const follower = this.followerOf(runner, runId);
    clearTimeout(follower.acceptTimer ?? undefined);
    follower.acceptTimer = null;
  }

  // The batch stored before the Runner is answered: a failure answers it, and it sends the batch again.
  async logs(runner: PairedRunnerRef, runId: string, { lines }: RunnerLogsBody): Promise<void> {
    await this.followerOf(runner, runId).report.logs(lines);
  }

  init(runner: PairedRunnerRef, runId: string, event: InitEvent): void {
    const follower = this.followerOf(runner, runId);
    follower.sessionId = event.sessionId ?? follower.sessionId;
    follower.report.init(event);
  }

  result(runner: PairedRunnerRef, runId: string, body: RunnerResultBody): void {
    const follower = this.followerOf(runner, runId);
    this.followers.delete(runId);
    clearTimeout(follower.acceptTimer ?? undefined);
    this.end(follower, body);
  }

  // The person's stream closed: the runs it held wait for their Runner, unattended, until the
  // tolerance period ends — a period already running (the Runner connected again, and went before
  // its hello) goes on.
  awaitRunner(userId: string): void {
    this.tolerances.set(userId, this.tolerances.get(userId) ?? this.waitForRunner(userId));
  }

  // The person's Runner is back (its hello), or gone for good (revoked): no period runs any more.
  stopWaiting(userId: string): void {
    clearTimeout(this.tolerances.get(userId));
    this.tolerances.delete(userId);
  }

  private waitForRunner(userId: string): NodeJS.Timeout {
    const waiting = this.followedOf(userId).map((runId) => this.followers.get(runId));
    waiting.forEach((follower) => follower?.report.unattended(RUNNER_DISCONNECTED));
    this.logger.warn(
      `The stream of person ${userId}'s Runner closed, with ${waiting.length} run(s) followed: they wait ${RUNNER_RECONNECT_TOLERANCE_MS / 1_000} s for it`,
    );
    // Not a reason for the process to stay: a stopping API records nothing anyway.
    return setTimeout(() => this.giveUp(userId), RUNNER_RECONNECT_TOLERANCE_MS).unref();
  }

  // The Runner did not come back in time: every run that waited for it ends interrupted.
  private giveUp(userId: string): void {
    this.tolerances.delete(userId);
    const waiting = this.followedOf(userId);
    waiting.forEach((runId) =>
      this.release(userId, runId, { message: RUN_ENDINGS.runnerStopped, kind: 'interrupted' }),
    );
    this.logger.warn(
      `The Runner of person ${userId} did not come back: ${waiting.length} run(s) ended`,
    );
  }

  // A run is reported only by the Runner of its member's person: any other is told the API follows
  // no such run, as for one that does not exist.
  private followerOf(runner: PairedRunnerRef, runId: string): Follower {
    const follower = this.followers.get(runId);
    return assertFound(
      follower?.userId === runner.userId ? follower : null,
      () => new RunnerRunUnknown(runId),
    );
  }

  private end(follower: Follower, body: RunnerResultBody): void {
    switch (body.ended) {
      case 'finished':
        follower.resolve({
          result: body.result,
          failure: body.failure,
          failureKind: body.failureKind,
          sessionId: body.sessionId,
          sandbox: body.sandbox,
          refusedFolders: body.refusedFolders,
        });
        return;
      case 'not_started':
        follower.reject(new JobNotStarted(body.reason, body.refusedFolders));
        return;
      default: {
        const exhaustive: never = body;
        return exhaustive;
      }
    }
  }
}
