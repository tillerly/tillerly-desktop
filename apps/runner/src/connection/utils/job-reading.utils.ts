import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { ID_REFUSED } from '../../protocol/common/common.constants';
import { RUNNER_UPDATE } from '../../protocol/runners/runners.constants';
import {
  runJobIdSchema,
  runJobSchema,
} from '../../protocol/runs/remote-runner/remote-runner.validators';
import type { JobReading, JobUnreadKind } from '../connection.types';

// A job's event as the Runner reads it (D137): whole, or its run alone. A job written for a later
// Runner — a value of a policy it does not know, a field it requires gone — is refused by its run at
// once, naming the paths it could not read and how to update the Runner, rather than ignored until
// the API gives up on it. A job naming a folder by an id of another shape (D176) is refused by
// its run too, as a job no update would read. A job whose run cannot be read either is not refused:
// it throws, and the event is logged as unread.
@Injectable()
export class JobReadingUtils {
  // Why a job not read whole is refused, by what its paths are.
  private readonly reasons: Record<JobUnreadKind, (paths: string) => string> = {
    id: (paths) =>
      `This job names a folder of this machine by ${paths}, which is not an id: refused`,
    later: (paths) => `This machine cannot read ${paths} of this job: ${RUNNER_UPDATE}`,
  };

  of(data: string): JobReading {
    const body: unknown = JSON.parse(data);
    const read = runJobSchema.safeParse(body);
    return read.success
      ? { outcome: 'read', job: read.data }
      : {
          outcome: 'unread',
          runId: runJobIdSchema.parse(body).runId,
          reason: this.reasonOf(read.error),
        };
  }

  // The paths only: zod's messages may quote what they expected, never needed here. An id of another
  // shape is said alone: no update of the Runner would read it.
  private reasonOf(error: z.ZodError): string {
    const ids = error.issues.filter((issue) => issue.message === ID_REFUSED);
    return ids.length > 0
      ? this.reasons.id(this.pathsOf(ids))
      : this.reasons.later(this.pathsOf(error.issues));
  }

  private pathsOf(issues: readonly z.core.$ZodIssue[]): string {
    return Array.from(
      new Set(issues.map((issue) => issue.path.map(String).join('.') || 'job')),
    ).join(', ');
  }
}
