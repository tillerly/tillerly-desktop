import { type BeforeApplicationShutdown, Injectable, Logger } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ConnectorHealthService } from '../../connectors/connector-health.service';
import { RunEventsService } from './run-events.service';
import { RunLogsService } from './run-logs.service';
import { RunLifecycleRepository } from '../run-lifecycle.repository';
import { RunPlanWorkRepository } from '../run-plan-work.repository';
import { RunTokensService } from './run-tokens.service';
import { Runner } from '../runner.port';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import type {
  Conclusion,
  FinishInput,
  HeldRun,
  RunEnding,
  RunLog,
  RunnerHandOff,
  RunRecording,
  StartedRun,
} from './dispatch.interface';
import type {
  PlannableRun,
  RunContext,
  RunFinishedEvent,
  RunFollowing,
  RunningRun,
} from '../runs.interface';
import type { RunFinishWrite, RunStartWrite } from '../runs.types';
import type { RunPlan } from '../planning/planning.interface';
import type { RunJob, RunnerResult } from '@tillerly/runner/protocol/runs/runs.interface';
import type { DispatchPhase, HeldState } from './dispatch.types';
import type { InitEvent } from '@tillerly/runner/protocol/runs/runs.types';
import { RunLogLinesUtils } from '../utils/run-log-lines.utils';
import { RunOutcomeUtils } from '../utils/run-outcome.utils';
import { SlotNameUtils } from '../utils/slot-name.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The dispatch side of a run: starts it, issues and revokes its run token, hands its job to the
// Runner, writes what the Runner reports into the run's log, and stores the outcome: status,
// duration, turns and its cost in dollars (D112).
@Injectable()
export class RunDispatchService implements BeforeApplicationShutdown {
  private readonly logger = new Logger('RunDispatchService');
  // The runs held now, from before they start: what Stop on the dashboard can reach.
  private readonly held = new Map<string, HeldRun>();
  // 'stopping' once the service stops: the sessions that end meanwhile are not recorded; the next
  // start follows them again or marks them interrupted.
  private phase: DispatchPhase = 'serving';

  // What is written of a run, by phase: nothing once the service is stopping — the database may be
  // closed already, and the Runner's stream closing is not the Runner's absence.
  private readonly recordings: Record<DispatchPhase, RunRecording> = {
    serving: {
      conclude: (conclusion) => this.record(conclusion),
      unattended: (runId, reason) => this.recordUnattended(runId, reason),
    },
    stopping: {
      conclude: () => Promise.resolve(),
      unattended: () => undefined,
    },
  };

  // What follows a run's start: its job handed to the Runner, and the report to record; none for a
  // run no longer queued — cancelled meanwhile, it keeps its ending and runs nothing; no longer this
  // member's, its next dispatch prepares it for its new owner; paused meanwhile, it waits.
  private readonly afterStart: Record<
    RunStartWrite,
    (started: StartedRun) => Promise<RunnerResult[]>
  > = {
    started: async (started) => [await this.handOff(started)],
    not_queued: () => Promise.resolve([]),
  };

  // How a job reaches the Runner: a run stopped while it was started never does.
  private readonly handOffs: Record<HeldState, (handOff: RunnerHandOff) => Promise<RunnerResult>> =
    {
      held: ({ job, log, owner }) =>
        this.runner.run(owner, job, this.reporterOf(job.runId, owner, log)),
      stopped: () =>
        Promise.resolve({
          result: null,
          failure: RUN_ENDINGS.cancelled,
          failureKind: 'cancelled',
          sessionId: null,
          sandbox: null,
          refusedFolders: [],
        }),
    };

  // Whether a run's end is announced: a run cancelled meanwhile already announced its own.
  private readonly announcements: Record<
    RunFinishWrite,
    (event: RunFinishedEvent) => Promise<void>
  > = {
    recorded: (event) => this.events.emitFinished(event),
    not_running: () => Promise.resolve(),
  };

  constructor(
    private readonly lifecycle: RunLifecycleRepository,
    private readonly planWork: RunPlanWorkRepository,
    private readonly runner: Runner,
    private readonly logs: RunLogsService,
    private readonly tokens: RunTokensService,
    private readonly connectors: ConnectorHealthService,
    private readonly events: RunEventsService,
    private readonly outcomes: RunOutcomeUtils,
    private readonly lines: RunLogLinesUtils,
    private readonly slots: SlotNameUtils,
    private readonly optional: OptionalUtils,
    private readonly errors: ErrorUtils,
  ) {}

  // The service is stopping: nothing is written — the database may be closed already. The Runner
  // keeps their harnesses running, and the next start follows them again; if it stopped too, the
  // next start marks them interrupted.
  beforeApplicationShutdown(): void {
    this.phase = 'stopping';
  }

  // Stops a run the dispatch holds; false when it holds none of that id.
  stop(runId: string): boolean {
    this.held.get(runId)?.stop();
    return this.held.has(runId);
  }

  // Stops every run the dispatch holds of these members, those being started included: the ids it
  // stopped.
  stopOf(owners: readonly OwnerRef[]): string[] {
    const members = new Set(owners.map(({ memberId }) => memberId));
    const ids = Array.from(this.held.entries())
      .filter(([, held]) => members.has(held.owner.memberId))
      .map(([runId]) => runId);
    ids.forEach((runId) => this.stop(runId));
    return ids;
  }

  async execute(run: PlannableRun, plan: RunPlan): Promise<void> {
    const log = this.logs.open(run.id);
    const { token, hash } = this.tokens.issue(this.contextOf(run, plan.resolverCount));
    const startedAt = new Date();
    // Held from before it starts, so that a Stop that arrives while it is started is heard.
    const held = this.hold(run.id, run.owner);
    let reports: RunnerResult[];
    // From the first write on, everything is inside the try: a run that cannot start once started is
    // finished as failed and its token revoked. One whose start write itself failed is still queued:
    // finishing it matches nothing, and the next dispatch takes it again (runs.md, Against the
    // standards).
    try {
      const write = await this.lifecycle.start(run.id, {
        owner: run.owner,
        startedAt,
        harnessKey: plan.job.harnessKey,
        harnessVersion: plan.harnessVersion,
        prompt: plan.prompt,
        model: plan.job.model,
        runTokenHash: hash,
      });
      reports = await this.afterStart[write]({ run, plan, log, held, token });
    } catch (error) {
      reports = [
        {
          result: null,
          failure: `The run could not start: ${this.errors.messageOf(error)}`,
          // Refused by its Runner (not_started, a capability it lacks) or by the API before the job.
          failureKind: 'job_refused',
          sessionId: null,
          sandbox: null,
          refusedFolders: this.outcomes.refusedFoldersOf(error),
        },
      ];
    }
    // Held until its ending is recorded: a Runner's arrival meanwhile must not take it for a run an
    // earlier process left running (RunReconciliationService.interruptLeft).
    try {
      for (const report of reports) {
        await this.conclude({ run, log, startedAt, report });
      }
    } finally {
      this.release(run.id, token);
    }
  }

  // A run an earlier process of the service started, which the Runner reports it still holds: its
  // token is valid again, a Stop reaches it, and its outcome is recorded when the Runner sends it.
  // Everything up to the Runner's resume happens before the first await: the Runner sends nothing of
  // the run before its hello is answered, and by then it is followed.
  async resume(run: RunningRun, runToken: string): Promise<void> {
    this.logger.log(`Run ${run.id} (${this.slotNameOf(run)}) is still running on the Runner`);
    // Attended again: the reason the previous process left, if its Runner's stream had closed, goes.
    this.onUnattended(run.id, null);
    const log = this.logs.reopen(run.id);
    this.tokens.register(runToken, this.contextOf(run, run.actor.configuration.instances));
    this.hold(run.id, run.owner);
    let report: RunnerResult;
    try {
      report = await this.runner.resume(run.owner, run.id, this.reporterOf(run.id, run.owner, log));
    } catch (error) {
      report = {
        result: null,
        failure: this.errors.messageOf(error),
        // Its Runner could not follow it again: the run is lost with it.
        failureKind: 'interrupted',
        sessionId: null,
        sandbox: null,
        refusedFolders: [],
      };
    }
    try {
      await this.conclude({ run, log, startedAt: run.startedAt, report });
    } finally {
      this.release(run.id, runToken);
    }
  }

  // The runs held now: the ones a restart's interruption must leave running.
  heldIds(): string[] {
    return [...this.held.keys()];
  }

  // Holds a run until its outcome is known. Its Stop goes to its owner's Runner; a job not handed to
  // the Runner yet is not held there, and will not be sent.
  private hold(runId: string, owner: OwnerRef): HeldRun {
    const held: HeldRun = {
      state: 'held',
      owner,
      stop: () => {
        held.state = 'stopped';
        // Its person not read (a database away): the Runner is told nothing, the run ends as it is.
        this.runner
          .cancel(owner, runId)
          .catch((error: unknown) =>
            this.logger.warn(`Could not stop run ${runId}: ${this.errors.messageOf(error)}`),
          );
      },
    };
    this.held.set(runId, held);
    return held;
  }

  private release(runId: string, token: string): void {
    this.held.delete(runId);
    this.tokens.revoke(token);
  }

  // Records how the run ended and announces it — unless the service is stopping: the next start
  // marks the run interrupted, or follows it again when the Runner still holds it.
  private conclude(conclusion: Conclusion): Promise<void> {
    return this.recordings[this.phase].conclude(conclusion);
  }

  private async record({ run, log, startedAt, report }: Conclusion): Promise<void> {
    const ending = await this.finish({
      run,
      log,
      startedAt,
      result: report.result,
      failure: report.failure,
      failureKind: report.failureKind,
      sandbox: report.sandbox,
      refusedFolders: report.refusedFolders,
    });
    await this.announcements[ending.write]({
      runId: run.id,
      owner: run.owner,
      actorType: run.actor.type,
      slot: run.slot,
      projectId: run.projectId,
      planId: run.planId,
      planTicketId: run.planTicketId,
      status: ending.status,
      summary: report.result?.summary ?? null,
      error: ending.error,
      failureKind: ending.failureKind,
      sessionId: report.sessionId,
    });
  }

  // Who calls the workflow MCP server with the run's token.
  private contextOf(run: PlannableRun, resolverCount: number): RunContext {
    return {
      runId: run.id,
      owner: run.owner,
      projectId: run.projectId,
      planId: run.planId ?? run.planTicket?.planId ?? null,
      actorType: run.actor.type,
      slot: run.slot,
      resolverCount,
    };
  }

  // Hands a started run's job to the Runner, which reports into the run's log as the harness prints.
  private async handOff({ run, plan, log, held, token }: StartedRun): Promise<RunnerResult> {
    log.append(this.lines.starting(this.slotNameOf(run), run, plan));
    await this.planWork.bindPlanMessages(run.id, plan.planMessageIds);
    // Before its job reaches the Runner: a planner turn that starts a conversation records its prompt.
    await this.events.emitStarted({
      runId: run.id,
      prompt: plan.prompt,
      planConversation: plan.planConversation,
    });
    // The Runner numbers its lines after the ones written so far.
    const job: RunJob = {
      ...plan.job,
      secrets: { ...plan.job.secrets, runToken: token },
      logSeq: log.lastSeq,
    };
    return this.handOffs[held.state]({ job, log, owner: run.owner });
  }

  // Where a Runner's reports of a run go: its numbered lines into the run's log, its start to the
  // run and the connectors, and whether its Runner is connected to the run's blocked reason — the
  // dashboard says why a running session is unattended. The log is the Runner's to number: a line of
  // the dispatch's own in the middle would take the number of one of its lines.
  private reporterOf(runId: string, owner: OwnerRef, log: RunLog): RunFollowing {
    return {
      logs: (lines) => log.writeBatch(lines),
      init: (event) => this.onInit(runId, owner, event),
      unattended: (reason) => this.onUnattended(runId, reason),
    };
  }

  private onUnattended(runId: string, reason: string | null): void {
    this.recordings[this.phase].unattended(runId, reason);
  }

  private recordUnattended(runId: string, reason: string | null): void {
    void this.lifecycle.setUnattended(runId, reason).catch((error: unknown) => {
      this.logger.warn(
        `Could not record whether run ${runId} is attended: ${this.errors.messageOf(error)}`,
      );
    });
  }

  // The harness started its session: its conversation id, when it gave one, is stored, and the MCP
  // servers it loaded tell the connectors whether they work.
  // The servers are the run owner's connectors (D30).
  private onInit(runId: string, owner: OwnerRef, event: InitEvent): void {
    for (const sessionId of this.optional.listOf(event.sessionId)) {
      void this.lifecycle.setSessionId(runId, sessionId).catch(() => undefined);
    }
    void this.connectors.recordHarnessServers(event.mcpServers, owner).catch((error: unknown) => {
      this.logger.warn(
        `Could not record the MCP servers of run ${runId}: ${this.errors.messageOf(error)}`,
      );
    });
  }

  private async finish({
    run,
    log,
    startedAt,
    result,
    failure,
    failureKind,
    sandbox,
    refusedFolders,
  }: FinishInput): Promise<RunEnding> {
    // The Runner's lines stored first: the result line follows the last of them.
    await log.flush();
    const finishedAt = new Date();
    const durationMs = result?.durationMs ?? finishedAt.getTime() - startedAt.getTime();
    const costUsd = result?.costUsd ?? null;
    const error = failure ?? this.outcomes.resultErrorOf(result);
    const status = this.outcomes.statusOf({ failure, error });
    const kind = this.outcomes.failureKindOf(status, failureKind);

    for (const line of this.lines.ending({ status, durationMs, result, costUsd }, error)) {
      log.append(line);
    }
    await log.flush();

    const write = await this.lifecycle.finish(run.id, {
      status,
      finishedAt,
      durationMs,
      numTurns: result?.numTurns ?? null,
      costUsd,
      summary: result?.summary ?? null,
      error,
      failureKind: kind,
      permissionDenials: result?.permissionDenials ?? null,
      sandbox,
      refusedFolders,
    });
    this.logger.log(
      `Run ${run.id} (${this.slotNameOf(run)}, ${this.lines.subjectOf(run)}): ${status}`,
    );
    return { status, error, failureKind: kind, write };
  }

  private slotNameOf(run: PlannableRun): string {
    return this.slots.nameOf({ actorType: run.actor.type, slot: run.slot });
  }
}
