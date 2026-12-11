import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom, ReplaySubject } from 'rxjs';
import { ErrorUtils } from '../../common/utils/error.utils';
import { RunDispatchService } from '../dispatch/run-dispatch.service';
import { RunPlannerService } from '../planning/run-planner.service';
import type { Blocked } from '../planning/planning.interface';
import type { RunPreparation } from '../planning/planning.types';
import { BlockedUtils } from '../planning/utils/blocked.utils';
import { RunLifecycleRepository } from '../run-lifecycle.repository';
import type { PlannableRun, RunningRun } from '../runs.interface';
import { RunQueueRepository } from './run-queue.repository';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The dispatcher: starts every queued run whose slot is free and whose preparation succeeds. Each
// agent slot (the triage, each resolver of a member) runs one session at a time, across all
// projects; the planner and the publisher one at a time per plan. Queued runs wait for their slot,
// and for whatever blocks them (a login, an expired credential). Its state is in memory — the slots
// busy now, whether a pass runs — and rebuilt at start from the runs the Runners report (see
// RunReconciliationService), which opens it.
@Injectable()
export class RunDispatchLoopService {
  private readonly logger = new Logger('RunDispatchLoopService');
  // Which slots have a process right now. Rebuilt on start: from the runs the Runner reports it still
  // holds; the others left running are failed.
  private readonly busySlots = new Set<string>();
  private dispatching = false;
  private dispatchAgain = false;
  // The members whose Runner changed since the last pass: the next one reads again why their runs
  // behind a busy slot wait.
  private rechecks = new Set<string>();
  // Emits once the waits for the members' Runners are set: nothing is dispatched before.
  private readonly reconciled = new ReplaySubject<void>(1);

  constructor(
    private readonly queue: RunQueueRepository,
    private readonly lifecycle: RunLifecycleRepository,
    private readonly planner: RunPlannerService,
    private readonly dispatcher: RunDispatchService,
    private readonly errors: ErrorUtils,
    private readonly blocked: BlockedUtils,
  ) {}

  // The start reconciliation set the waits for the members' Runners: the dispatch may start.
  open(): void {
    this.reconciled.next();
  }

  // A pass, not awaited: what the enqueue paths and the arrivals call.
  kick(): void {
    void this.dispatch();
  }

  // A pass that also reads again why the member's runs behind a busy slot wait: their Runner was
  // paired, revoked or went (D150).
  recheck(owner: OwnerRef): void {
    this.rechecks.add(this.ownerKeyOf(owner));
    this.kick();
  }

  // Starts every queued run whose slot is free and whose plan is complete. Calls that arrive
  // while a dispatch is running make it loop once more instead of running in parallel. Nothing starts
  // before the waits for the members' Runners are set.
  async dispatch(): Promise<void> {
    if (this.dispatching) {
      this.dispatchAgain = true;
      return;
    }
    this.dispatching = true;
    try {
      await firstValueFrom(this.reconciled);
      do {
        this.dispatchAgain = false;
        await this.dispatchOnce();
      } while (this.dispatchAgain);
    } catch (error) {
      this.logger.error(`Dispatch failed: ${this.errors.messageOf(error)}`);
    } finally {
      this.dispatching = false;
    }
  }

  // A run the Runner still holds, followed again: it holds its slot until its outcome is recorded.
  follow(run: RunningRun, runToken: string): void {
    this.occupy(run, () => this.dispatcher.resume(run, runToken));
  }

  private async dispatchOnce(): Promise<void> {
    const rechecked = this.takeRechecks();
    const queued = await this.queue.queued();
    const behind: PlannableRun[] = [];
    for (const run of queued) {
      // A run started earlier in this same pass holds its slot already.
      if (this.busySlots.has(this.slotKeyOf(run))) {
        behind.push(run);
        continue;
      }
      const preparation = await this.planner
        .prepare(run)
        .catch((error: unknown): RunPreparation => this.blocked.of(this.errors.messageOf(error)));
      await this.dispatchRun(run, preparation);
    }
    await this.recheckBehind(behind.filter((run) => rechecked.has(this.ownerKeyOf(run.owner))));
  }

  // Runs behind a busy slot are not prepared, so a pass leaves why they wait as it was. After their
  // member's Runner changed, the rules are read again: what holds one is written (RunBlocked on a
  // change), and one only its slot holds has its reason cleared.
  private async recheckBehind(runs: PlannableRun[]): Promise<void> {
    for (const run of runs) {
      const blocked = await this.planner
        .blockerOf(run)
        .catch((error: unknown): Blocked => this.blocked.of(this.errors.messageOf(error)));
      await (blocked ? this.hold(run, blocked) : this.lifecycle.unblock(run.id));
    }
  }

  // The members whose Runner changed, taken by the pass that reads them: one arriving meanwhile waits
  // for the next.
  private takeRechecks(): ReadonlySet<string> {
    const taken = this.rechecks;
    this.rechecks = new Set<string>();
    return taken;
  }

  private async dispatchRun(run: PlannableRun, preparation: RunPreparation): Promise<void> {
    if (!preparation.ok) {
      await this.hold(run, preparation);
      return;
    }
    this.occupy(run, () => this.dispatcher.execute(run, preparation.plan));
  }

  // The run holds its slot while the dispatch runs it; once it settles, the slot is free and the next
  // pass starts.
  private occupy(run: PlannableRun, work: () => Promise<void>): void {
    const slotKey = this.slotKeyOf(run);
    this.busySlots.add(slotKey);
    void work()
      .catch((error: unknown) =>
        this.logger.error(`Run ${run.id} crashed: ${this.errors.messageOf(error)}`),
      )
      .finally(() => {
        this.busySlots.delete(slotKey);
        void this.dispatch();
      });
  }

  // A run that cannot start waits, telling why; one with nothing left to do is dropped, by its owner:
  // a run a Reassign moved since it was read is the new owner's, and stays queued. A reason the pass
  // read unchanged is not written again: the write itself announces RunBlocked only on a change
  // (D150), and the check spares a transaction per waiting run on every pass.
  private async hold(run: PlannableRun, blocked: Blocked): Promise<void> {
    if (blocked.cancel) {
      await this.lifecycle.cancelOwn(run.owner, run.id, blocked.reason, new Date());
      return;
    }
    if (run.blockedReason !== blocked.reason || run.blockedCode !== blocked.code) {
      await this.lifecycle.block(run.id, { reason: blocked.reason, code: blocked.code });
    }
  }

  private ownerKeyOf({ tenantId, memberId }: OwnerRef): string {
    return `${tenantId}:${memberId}`;
  }

  // A planner and a publisher hold one slot per plan; the others one per slot of their member, across
  // the member's projects: the slots are a place on each member's Runner (D58), so the resolver 1 of
  // two members runs at once, and so do their triages.
  private slotKeyOf(run: PlannableRun): string {
    return run.planId
      ? `${run.actorId}:plan:${run.planId}`
      : `${run.owner.tenantId}:${run.owner.memberId}:${run.actorId}:${run.slot}`;
  }
}
