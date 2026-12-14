import { Injectable } from '@nestjs/common';
import { TriageScheduleQueriesService } from '../../../triage-schedules/triage-schedule-queries.service';
import type { TargetTicket } from '../../runs.types';
import { RunViewsRepository } from '../../views/run-views.repository';
import type { ProjectSessionKind, SessionWindowInput } from '../planning.interface';
import { TriageWindowUtils } from '../utils/triage-window.utils';

// A triage's session on its project (D193): it works on no ticket, in the project's repository, and
// reads the errors since its project's last successful triage started, at most as far back as its
// member chose.
@Injectable()
export class TriageTargetStrategy implements ProjectSessionKind {
  readonly checkout = 'repository';

  constructor(
    private readonly views: RunViewsRepository,
    private readonly triageSchedules: TriageScheduleQueriesService,
    private readonly windows: TriageWindowUtils,
  ) {}

  ticket(): Promise<TargetTicket | null> {
    return Promise.resolve(null);
  }

  async window({ owner, actorId, projectId, now }: SessionWindowInput): Promise<string> {
    return this.windows.of({
      lastStart: await this.views.lastSucceededStart(actorId, projectId),
      maxHours: await this.triageSchedules.triageWindowOf(owner, projectId),
      now,
    });
  }
}
