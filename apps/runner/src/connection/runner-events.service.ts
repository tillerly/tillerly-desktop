import { Injectable, Logger } from '@nestjs/common';
import type { RunnerEventType } from '../protocol/runs/remote-runner/remote-runner.types';
import {
  runnerAskEventSchema,
  runnerCancelEventSchema,
  runnerEventTypeSchema,
  runnerRemoveWorktreeEventSchema,
} from '../protocol/runs/remote-runner/remote-runner.validators';
import type { ControlPlaneEvent } from '../control-plane/control-plane.interface';
import { PermissionRequestsService } from '../permissions/permission-requests.service';
import { permissionAnsweredSchema } from '../protocol/policies/policies.validators';
import { RunnerHarnessesService } from '../harnesses/runner-harnesses.service';
import { RunnerScanService } from '../projects/runner-scan.service';
import { LocalRunner } from '../sessions/local-runner.service';
import { RunnerWorktreesService } from '../worktrees/runner-worktrees.service';
import type { HeardAsk } from './connection.interface';
import type { JobReading } from './connection.types';
import { HeldRunsService } from './held-runs.service';
import { JobReadingUtils } from './utils/job-reading.utils';

// What the Runner does with each event the control plane pushes, by its name: a job is taken, a run
// cancelled; asked, it checks its harnesses or reads the usage (RunnerHarnessesService),
// lists its person's repositories folder (RunnerScanService), or lists its worktrees or
// deletes one (RunnerWorktreesService) — each ask with the API's time of it and the tenant
// whose page asked it (D175), which its answer carries back; and its person's answer to a Permission request of a session (D154), applied
// once (PermissionRequestsService: one sent again at a hello is ignored).
@Injectable()
export class RunnerEventsService {
  private readonly logger = new Logger('Runner');

  private readonly handlers: Record<RunnerEventType, (data: string) => void> = {
    job: (data) => this.jobOf(this.jobReading.of(data)),
    cancel: (data) => {
      this.runner.cancel(runnerCancelEventSchema.parse(JSON.parse(data)).runId);
    },
    check: (data) => {
      this.harnesses.heard('check', this.askedAtOf(data));
      void this.harnesses.sendReport();
    },
    usage: (data) => {
      this.harnesses.heard('usage', this.askedAtOf(data));
      void this.harnesses.sendUsage();
    },
    scan: (data) => {
      this.scans.heard(this.askOf(data));
      void this.scans.send();
    },
    worktrees: (data) => {
      this.worktrees.heard(this.askOf(data));
      void this.worktrees.send();
    },
    'remove-worktree': (data) => {
      // A deletion is answered by its own report, never by a listing, with the tenant
      // whose page asked it.
      const { askedAt, worktree, tenantId } = runnerRemoveWorktreeEventSchema.parse(
        JSON.parse(data),
      );
      void this.worktrees.remove(worktree, { askedAt: new Date(askedAt), tenantId });
    },
    'permission-answered': (data) => {
      this.permissions.answered(permissionAnsweredSchema.parse(JSON.parse(data)));
    },
  };

  constructor(
    private readonly held: HeldRunsService,
    private readonly runner: LocalRunner,
    private readonly harnesses: RunnerHarnessesService,
    private readonly scans: RunnerScanService,
    private readonly worktrees: RunnerWorktreesService,
    private readonly jobReading: JobReadingUtils,
    private readonly permissions: PermissionRequestsService,
  ) {}

  // An event the Runner cannot read is logged by its name only: a job carries credentials.
  onEvent({ type, data }: ControlPlaneEvent): void {
    const known = runnerEventTypeSchema.safeParse(type);
    try {
      if (known.success) {
        this.handlers[known.data](data);
      }
    } catch {
      this.logger.error(`Could not read a ${type} event of the API: ignored`);
    }
  }

  // A job read whole is taken; one this Runner cannot read is refused by its run (D137).
  private jobOf(reading: JobReading): void {
    switch (reading.outcome) {
      case 'read':
        this.held.take(reading.job);
        return;
      case 'unread':
        this.held.refuse(reading.runId, reading.reason);
        return;
      default: {
        const exhaustive: never = reading;
        return exhaustive;
      }
    }
  }

  // When the API asked, as its event says it.
  private askedAtOf(data: string): Date {
    return this.askOf(data).askedAt;
  }

  // When the API asked, and the tenant whose page asked it (D175: null from an older API).
  private askOf(data: string): HeardAsk {
    const { askedAt, tenantId } = runnerAskEventSchema.parse(JSON.parse(data));
    return { askedAt: new Date(askedAt), tenantId };
  }
}
