import type {
  NewFollowUp,
  NewRun,
  RunBlock,
  RunInterruption,
  RunOutcome,
  RunStart,
} from './runs.interface';
import type { RunFinishWrite, RunStartWrite, QueuedRunView } from './runs.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// The statements that move a run along its lifecycle, each conditional on the status it leaves and
// each announcing it in the outbox (RunQueued, RunStarted, RunFinished): the queue creates and
// cancels, the dispatch starts and finishes. See "Status writes as implemented" in runs.md.
export abstract class RunLifecycleRepository {
  abstract create(run: NewRun): Promise<QueuedRunView>;

  // The ticket's follow-up queued now, or the one already queued (the partial unique index
  // runs_one_queued_follow_up_per_ticket, D60): two writers at once, one row, and both answered it.
  abstract queueFollowUp(run: NewFollowUp): Promise<QueuedRunView>;

  // The run, or null when its slot already has a queued or running session of its own on the project
  // (the partial unique index runs_one_active_per_slot_key): two writers at once, one row.
  abstract createOnFreeSlot(run: NewRun): Promise<QueuedRunView | null>;

  // Cancels a run while it is queued or running; a finished run stays as it ended.
  abstract cancel(tenant: TenantRef, id: string, reason: string, at: Date): Promise<void>;

  // The same, by its owner: a run reassigned meanwhile is no longer theirs, and stays as it is.
  abstract cancelOwn(owner: OwnerRef, id: string, reason: string, at: Date): Promise<void>;

  // After a start, fails every run of the member left running but the ones their Runner reported it
  // still holds, or that this process started since.
  abstract markInterrupted(
    owner: OwnerRef,
    ending: RunInterruption,
    keep: readonly string[],
  ): Promise<number>;

  // Writes why a queued run waits and announces RunBlocked with its code (D150), only when the run is
  // still queued and the reason changed: nothing is written or announced otherwise.
  abstract block(id: string, block: RunBlock): Promise<void>;

  // Clears why a queued run waited, when nothing holds it any more but its busy slot: no event, so
  // that a wait for the Runner is read to the run's next RunBlocked, start or end (D150).
  abstract unblock(id: string): Promise<void>;

  // Moves a queued run to running and announces RunStarted; 'not_queued' when the run is no longer
  // queued (cancelled meanwhile), no longer the member's it was prepared for (reassigned
  // meanwhile: its next dispatch prepares it for its new owner), or paused meanwhile by its person
  // (D204: it stays queued), and nothing is written.
  abstract start(id: string, start: RunStart): Promise<RunStartWrite>;

  abstract setSessionId(id: string, sessionId: string): Promise<void>;

  // Why a running run is unattended (its Runner is not connected), or null once it is attended again;
  // nothing is written when the run is no longer running.
  abstract setUnattended(id: string, reason: string | null): Promise<void>;

  // Records the outcome of a running run, clears why it was unattended, and announces RunFinished;
  // 'not_running' when the run is no longer running (cancelled meanwhile, which announced its own
  // RunFinished), and nothing is written.
  abstract finish(id: string, outcome: RunOutcome): Promise<RunFinishWrite>;
}
