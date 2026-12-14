import { Injectable } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { assertFound, assertNoRefusal } from '../common/assert';
import { HarnessAdapters } from '../harnesses/harness-adapters';
import { HarnessBinaries } from '../harnesses/harness-binaries.port';
import { HarnessBinaryNotFound } from '../harnesses/harnesses.errors';
import { Checkout } from '../projects/checkout.port';
import type { RunFailure } from '../protocol/runs/runs.interface';
import { RunningSessionsService } from '../ticket-tools/running-sessions.service';
import { RunFilesService } from './run-files.service';
import { SessionConfinementService } from './session-confinement.service';
import { SessionGrantsService } from './session-grants.service';
import type {
  PreparedOutcome,
  PreparedSession,
  ResolvedJob,
  SessionPreparationInput,
} from './sessions.interface';
import { MemberPolicyUtils } from './utils/member-policy.utils';

// What the harness of a job starts with on this machine, or why it does not (D193): the code's fixed
// limits on its member's Policy (D153), its harness's CLI here, its private folders (D176), the
// working area its checkout resolves, its session held for the Runner's tools by its run token (D86),
// then what it runs outside its sandbox (SessionGrantsService) and its confinement
// (SessionConfinementService). Each is released, in reverse order, once the harness is over or a
// refusal ended it: its proxy, its Permission requests, its session, its area, then its files, which
// hold its credentials and its run token. A refusal before `start` ends the job not_started.
@Injectable()
export class SessionPreparationService {
  constructor(
    private readonly harnesses: HarnessAdapters,
    private readonly binaries: HarnessBinaries,
    private readonly memberPolicy: MemberPolicyUtils,
    private readonly files: RunFilesService,
    private readonly checkout: Checkout,
    private readonly sessions: RunningSessionsService,
    private readonly grants: SessionGrantsService,
    private readonly confinement: SessionConfinementService,
  ) {}

  // Prepares the job, hands `start` what its harness starts with — called once, and again by its
  // caller for each start of its harness —, and releases what it opened.
  async within(
    input: SessionPreparationInput,
    start: (prepared: PreparedSession) => Promise<RunFailure | null>,
  ): Promise<PreparedOutcome> {
    const { job, active } = input;
    try {
      // Its private folders, each one folder under its root, or the job is refused before anything.
      const filesDir = this.files.dirOf(job.runId);
      const tmpDir = this.files.tmpDirOf(job.runId);
      const adapter = this.harnesses.get(job.harnessKey);
      // The code's fixed limits, whatever the job says, its harness's variables among them: a job
      // asking past them never starts.
      assertNoRefusal(this.memberPolicy.refusalOf(job.memberPolicy, adapter.reservedEnvPrefixes));
      const binaryPath = assertFound(
        await this.binaries.find(job.harnessKey),
        () => new HarnessBinaryNotFound(job.harnessKey),
      );
      const area = await this.checkout.resolve(job.workspace, active.stopping.signal);
      // What the tools of its MCP server answer the session with, by its run token (D86).
      this.sessions.hold(job.secrets.runToken, {
        runId: job.runId,
        tenant: job.tenant?.name ?? null,
        tickets: area.tickets,
        slotDir: area.paths.worktreesDir ?? null,
        stopping: active.stopping.signal,
      });
      try {
        return await this.inArea(input, start, { adapter, binaryPath, area, filesDir, tmpDir });
      } finally {
        this.sessions.release(job.secrets.runToken);
        this.checkout.release(area);
      }
    } finally {
      await this.files.remove(job.runId);
    }
  }

  // The job in the working area its checkout resolved: what the checkout had to say first (a fetch
  // that failed) opens its log; then its grants, then its confinement.
  private async inArea(
    input: SessionPreparationInput,
    start: (prepared: PreparedSession) => Promise<RunFailure | null>,
    resolved: ResolvedJob,
  ): Promise<PreparedOutcome> {
    const { job, tell } = input;
    const { adapter, area, tmpDir } = resolved;
    for (const dir of area.ensureDirs) {
      await mkdir(dir, { recursive: true });
    }
    // Its own TMPDIR, the user's alone.
    await this.files.makeTmpDir(job.runId);
    area.notices.forEach(tell);
    return this.grants.within(
      {
        job,
        area,
        active: input.active,
        output: input.output,
        tell,
        redact: input.redact,
        prompt: adapter,
      },
      (grants) =>
        this.confinement.within({ job, area, adapter, tmpDir, grants, tell }, (confined) =>
          start({
            adapter,
            binaryPath: resolved.binaryPath,
            area,
            sandbox: confined.sandbox,
            denials: confined.denials,
            filesDir: resolved.filesDir,
            tmpDir,
            machineVariables: confined.machineVariables,
          }),
        ),
    );
  }
}
