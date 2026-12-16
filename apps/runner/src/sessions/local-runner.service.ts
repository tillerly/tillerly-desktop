import { type BeforeApplicationShutdown, Injectable } from '@nestjs/common';
import type {
  RunFailure,
  RunJob,
  RunnerResult,
  RunReporter,
} from '../protocol/runs/runs.interface';
import { ProcessUtils } from '../common/utils/process.utils';
import { TicketToolsServer } from '../ticket-tools/ticket-tools.server';
import { HarnessProcessService } from './harness-process.service';
import { RunFilesService } from './run-files.service';
import { SessionPreparationService } from './session-preparation.service';
import { UNKNOWN_SERVERS_RESTARTS } from './sessions.constants';
import type { ActiveJob, JobAttempt, JobOutput, PreparedJob } from './sessions.interface';
import { JobSpecUtils } from './utils/job-spec.utils';
import { RefusedFoldersUtils } from './utils/refused-folders.utils';
import { RunOutcomeUtils } from './utils/run-outcome.utils';

// What runs a job on this machine: the Runner process runs every job it receives with it
// (HeldRunsService.take). It holds the job so that a cancel or its own stop reaches it, has it
// prepared (SessionPreparationService.within, D193: everything before its harness, or why it does
// not start), fills the paths into the prompt (JobSpecUtils), starts the harness in a process group of
// its own and reports what it prints, its lines numbered after the job's logSeq
// (HarnessProcessService), starts it again once with the MCP servers nothing hid hidden, and stops it
// on a cancel, on the timeout of the actor, or when its process stops.
@Injectable()
export class LocalRunner implements BeforeApplicationShutdown {
  // The jobs running now: what a cancel can reach.
  private readonly active = new Map<string, ActiveJob>();

  constructor(
    private readonly preparation: SessionPreparationService,
    private readonly specs: JobSpecUtils,
    private readonly harnessProcess: HarnessProcessService,
    private readonly files: RunFilesService,
    private readonly processes: ProcessUtils,
    private readonly toolsServer: TicketToolsServer,
    private readonly outcomes: RunOutcomeUtils,
    private readonly refused: RefusedFoldersUtils,
  ) {}

  // Its process is stopping: every harness and what it started is stopped, and waited for, so that
  // no agent goes on working once it is gone — and so are the jobs, until their files are removed.
  // A job between two starts of its harness, or still writing its files, is told to stop too, so
  // that it never spawns one; a harness that already exited is not waited for.
  async beforeApplicationShutdown(): Promise<void> {
    const jobs = Array.from(this.active.values());
    jobs.forEach((job) => {
      job.stopReason = 'shutdown';
      job.stopping.abort();
    });
    const running = jobs.flatMap(({ child }) =>
      child && child.exitCode === null && child.signalCode === null ? [child] : [],
    );
    await Promise.all(running.map((child) => this.processes.stopGroup(child)));
    await Promise.all(jobs.map(({ ended }) => ended));
  }

  cancel(runId: string): boolean {
    const active = this.active.get(runId);
    if (!active) {
      return false;
    }
    // A job whose files are still being written has no process yet, and will not spawn one.
    active.stopReason = 'cancelled';
    active.stopping.abort();
    this.harnessProcess.terminate(active.child);
    return true;
  }

  // The files of every run it does not hold: what a job ended with no chance to remove them left
  // under <dataDir>/runs (a kill -9 of its process), with their credentials and run token. The runs
  // whose files were removed.
  removeFilesNotHeld(): Promise<string[]> {
    return this.files.removeAllBut((runId) => this.active.has(runId));
  }

  run(job: RunJob, report: RunReporter): Promise<RunnerResult> {
    const active: ActiveJob = {
      child: null,
      stopReason: null,
      stopping: new AbortController(),
      ended: Promise.resolve(),
      waitedMs: 0,
    };
    this.active.set(job.runId, active);
    // What failed once it was stopped — its checkout, the wait for its machine's confirmation, its
    // command secrets — ends as its stop says, never as a job its Runner refused (not_started).
    const outcome = this.runHeld(job, report, active).catch(
      (error: unknown) =>
        this.outcomes.stoppedResultOf(active.stopReason, job.timeoutMs) ?? Promise.reject(error),
    );
    active.ended = outcome.then(
      () => undefined,
      () => undefined,
    );
    return outcome;
  }

  private async runHeld(
    job: RunJob,
    report: RunReporter,
    active: ActiveJob,
  ): Promise<RunnerResult> {
    const output: JobOutput = {
      result: null,
      lastStderr: '',
      sessionId: null,
      seq: job.logSeq,
      unknownServers: [],
      missingServers: [],
      secretValues: {},
      hintedCaches: [],
    };
    try {
      const outcome = await this.preparation.within(
        {
          job,
          active,
          output,
          tell: (message) =>
            this.harnessProcess.report({
              report,
              output,
              entry: { kind: 'system', message, nested: false },
            }),
          redact: (text) => this.harnessProcess.redacted(text, output),
        },
        (prepared) =>
          this.runAttempt(
            this.attemptOf({ job, report, output, active, prepared }),
            UNKNOWN_SERVERS_RESTARTS,
          ),
      );
      return {
        result: output.result,
        failure: outcome.failure?.message ?? null,
        failureKind: outcome.failure?.kind ?? null,
        sessionId: output.sessionId,
        sandbox: outcome.sandbox,
        refusedFolders: this.refused.ofCaches(output.hintedCaches),
      };
    } finally {
      this.active.delete(job.runId);
    }
  }

  // A start of the harness of a prepared job: its invocation built at each attempt, from its spec.
  private attemptOf({ job, report, output, active, prepared }: PreparedJob): JobAttempt {
    return {
      job,
      area: prepared.area,
      adapter: prepared.adapter,
      binaryPath: prepared.binaryPath,
      prepare: () =>
        prepared.adapter.prepare(
          this.specs.specOf({
            job,
            area: prepared.area,
            binaryPath: prepared.binaryPath,
            sandbox: prepared.sandbox,
            denials: prepared.denials,
            filesDir: prepared.filesDir,
            toolsUrl: () => this.toolsServer.toolsUrl(),
            relayUrl: () => this.toolsServer.relayUrl(),
          }),
        ),
      report,
      output,
      active,
      tmpDir: prepared.tmpDir,
      machineVariables: prepared.machineVariables,
    };
  }

  // A session whose harness loaded MCP servers nothing hid — a WebSocket server `claude mcp list`
  // does not print, a connector of an account logged in meanwhile — is stopped at its start, before
  // its agent works, and started again with them hidden (the adapter remembers them); one that meets
  // servers nothing hid again fails, naming them.
  private async runAttempt(attempt: JobAttempt, restartsLeft: number): Promise<RunFailure | null> {
    const { active, output, report } = attempt;
    const failure = await this.harnessProcess.run({
      job: attempt.job,
      area: attempt.area,
      adapter: attempt.adapter,
      binaryPath: attempt.binaryPath,
      invocation: await attempt.prepare(),
      report: attempt.report,
      output: attempt.output,
      active: attempt.active,
      tmpDir: attempt.tmpDir,
      machineVariables: attempt.machineVariables,
    });
    if (active.stopReason !== 'unknown_servers' || restartsLeft === 0) {
      return failure;
    }
    const unknown = output.unknownServers;
    // Nothing of the session stopped is the run's: its result, its last error line, its conversation.
    // Cleared before anything is told, so that a stop heard meanwhile (a cancel, the Runner's own) is
    // kept and the next start never spawns.
    active.stopReason = null;
    output.unknownServers = [];
    output.result = null;
    output.lastStderr = '';
    output.sessionId = null;
    this.harnessProcess.report({
      report,
      output,
      entry: {
        kind: 'system',
        message: `The harness loaded MCP servers this session is not given (${unknown.join(', ')}): starting it again with them hidden`,
        nested: false,
      },
    });
    return this.runAttempt(attempt, restartsLeft - 1);
  }
}
