import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { TokensUtils } from '../common/utils/tokens.utils';
import type { RunnerStreamsService } from '../runner/runner-streams.service';
import { runJobSchema } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import { QUEUED_LINE } from '../runs/runs.constants';
import type { RunsBuilders } from '../runs/runs.builders';
import type { LocatedRun } from '../runs/runs.interface';
import type { RunsService } from '../runs/runs.service';
import type { AcmeWorld } from '../world/acme-world';
import type { JobsBuilders } from './jobs.builders';
import { SessionStarter } from './session-starter.port';
import { RUN_ID_PREFIX } from './sessions.constants';
import type { SessionStart } from './sessions.interface';
import type { StartedSession } from './sessions.types';

// The sessions the dashboard starts (D172): a run queued in the asker's tenant, its run token issued,
// and its job sent to their Runner at once when it is connected and greeted — else at its next hello.
// The fake sends no job but those: a session the dashboard asked for, or POST /_control/jobs.
export class SessionsService extends SessionStarter {
  constructor(
    private readonly world: AcmeWorld,
    private readonly runs: RunsService,
    private readonly builders: RunsBuilders,
    private readonly jobs: JobsBuilders,
    private readonly streams: RunnerStreamsService,
    private readonly tokens: TokensUtils,
  ) {
    super();
  }

  start(start: SessionStart): StartedSession {
    const userId = start.asker.user.id;
    const detail = this.builders.queuedOf(
      start,
      this.world.nextId(RUN_ID_PREFIX),
      !this.streams.isGreeted(userId),
    );
    const run = {
      detail,
      logs: [
        this.builders.logLineOf({
          seq: 1,
          kind: 'system',
          nested: false,
          message: QUEUED_LINE,
          detail: null,
        }),
      ],
      ownerUserId: userId,
      runToken: this.tokens.issue(),
      prompt: start.prompt,
    };
    this.runs.add(start.asker.tenant.id, run);
    this.send({ tenantId: start.asker.tenant.id, run });
    return this.builders.queuedViewOf(detail);
  }

  // A Runner said hello: the runs of its person waiting for it are sent.
  dispatchTo(userId: string): void {
    for (const located of this.runs.queuedOf(userId)) this.send(located);
  }

  private send(located: LocatedRun): void {
    const { run } = located;
    if (run.runToken === null || !this.streams.isGreeted(run.ownerUserId)) return;
    const job = runJobSchema.parse(
      this.jobs.jobOf(run, this.world.workTenantOf(located.tenantId), run.runToken),
    );
    this.streams.push(run.ownerUserId, { type: RUNNER_EVENTS.job, data: job });
  }
}
