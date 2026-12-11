import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { RunDispatchService } from '../dispatch/run-dispatch.service';
import { RunTokensService } from '../dispatch/run-tokens.service';
import { RunLifecycleRepository } from '../run-lifecycle.repository';
import { Runner } from '../runner.port';
import { RunNotHeld } from '../runs.errors';
import type { RunnerArrival } from '../runs.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { RunDispatchLoopService } from './run-dispatch-loop.service';
import { RunQueueRepository } from './run-queue.repository';

// The runs left running by an earlier process of the service, reconciled with the people's Runners:
// at start, and each time a person's Runner connects. Opens the dispatch once the waits are set.
@Injectable()
export class RunReconciliationService implements OnApplicationBootstrap {
  private readonly logger = new Logger('RunReconciliationService');
  // The arrivals, and the ends of the waits at start, one after the other.
  private arrivals: Promise<void> = Promise.resolve();

  constructor(
    private readonly queue: RunQueueRepository,
    private readonly lifecycle: RunLifecycleRepository,
    private readonly loop: RunDispatchLoopService,
    private readonly dispatcher: RunDispatchService,
    private readonly runner: Runner,
    private readonly tokens: RunTokensService,
    private readonly errors: ErrorUtils,
  ) {}

  onApplicationBootstrap(): void {
    this.runner.onConnect((arrival) => this.receive(arrival));
    // A Runner paired, revoked or gone: a pass reads again why its member's runs wait — those behind
    // a busy slot too —, so that what the dashboard says of them follows it (D150), not the next run
    // queued or the slot freed.
    this.runner.onChange((owner) => this.loop.recheck(owner));
    void this.reconcileAtStart();
  }

  // At start, the runs left running by the previous process, member by member: the ones a member's
  // Runner reports in its hello go on, the others are marked interrupted — at that hello, or once the
  // member's Runner has not come back for what is left of its tolerance (at least RUNNER_GRACE_MS).
  // A member's jobs are handed over only once their Runner's hello is handled, so the queue starts at
  // once.
  private async reconcileAtStart(): Promise<void> {
    try {
      for (const owner of await this.queue.ownersOfRunning()) {
        const wait = await this.runner.waitAtStart(owner);
        setTimeout(() => void this.inTurn(() => this.interruptLeft(owner)), wait).unref();
      }
    } catch (error) {
      this.logger.error(`Start reconciliation failed: ${this.errors.messageOf(error)}`);
    } finally {
      this.loop.open();
      this.loop.kick();
    }
  }

  // A person's Runner connected: the runs it holds that are still running, of any tenant of theirs, are
  // followed again — with the token their row keeps the hash of (D94) —, the others it is told to
  // stop, and each member's runs it did not report are interrupted. Arrivals, and the ends of the
  // waits at start, are handled one at a time.
  private receive(arrival: RunnerArrival): Promise<void> {
    return this.inTurn(async () => {
      await this.follow(arrival);
      for (const owner of arrival.owners) {
        await this.interruptLeft(owner);
      }
    });
  }

  private inTurn(work: () => Promise<void>): Promise<void> {
    this.arrivals = this.arrivals
      .then(work)
      .catch((error: unknown) =>
        this.logger.error(`A Runner's arrival failed: ${this.errors.messageOf(error)}`),
      )
      .finally(() => this.loop.kick());
    return this.arrivals;
  }

  // The member's runs left running by an earlier process that no Runner reported: never the ones
  // this process holds.
  private async interruptLeft(owner: OwnerRef): Promise<void> {
    const interrupted = await this.lifecycle.markInterrupted(
      owner,
      { reason: RUN_ENDINGS.interrupted, at: new Date() },
      this.dispatcher.heldIds(),
    );
    if (interrupted > 0) {
      this.logger.warn(
        `Marked ${interrupted} interrupted runs of member ${owner.memberId} as failed`,
      );
    }
  }

  private async follow(arrival: RunnerArrival): Promise<void> {
    const { owners, runs } = arrival;
    const running = await this.queue.findRunning(
      owners,
      runs.map(({ runId, runToken }) => ({ runId, runTokenHash: this.tokens.hashOf(runToken) })),
    );
    const kept = new Set(running.map((run) => run.id));
    const tokens = new Map(runs.map(({ runId, runToken }) => [runId, runToken]));
    for (const run of running) {
      this.loop.follow(
        run,
        assertFound(tokens.get(run.id), () => new RunNotHeld(run.id)),
      );
    }
    runs
      .filter(({ runId }) => !kept.has(runId))
      .forEach(({ runId }) => this.runner.stopReported(arrival, runId));
  }
}
