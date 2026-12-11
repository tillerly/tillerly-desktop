import type {
  CostTotals,
  ListRunsQuery,
  ListTriagesQuery,
  LogsQuery,
  RunDetailView,
  RunLogView,
  RunView,
  TriageRunView,
} from '@tillerly/contracts/runs/views/views.types';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { RunnerEvents } from '../runner/runner-events.port';
import type { AcmeWorld } from '../world/acme-world';
import type { PersonInTenant } from '../world/world.interface';
import type { RunsBuilders } from './runs.builders';
import type { RunsService } from './runs.service';
import type { PageOf } from './runs.types';

// What the runs' pages ask (D172), one method a route: the list and the Triage page by pages, a
// run's page and its log — where a job's log and result show —, the costs, a session stopped (its
// cancel pushed on its owner's Runner's stream) and a triage removed (its log gone, its cost kept).
export class RunPagesService {
  constructor(
    private readonly world: AcmeWorld,
    private readonly runs: RunsService,
    private readonly builders: RunsBuilders,
    private readonly runnerEvents: RunnerEvents,
  ) {}

  page(asker: PersonInTenant, query: ListRunsQuery): PageOf<RunView> {
    const page = this.runs.page(asker, query);
    return { items: page.items.map((run) => this.builders.viewOf(run.detail)), next: page.next };
  }

  costs(asker: PersonInTenant): CostTotals {
    return this.builders.costsOf(this.runs.all(asker.tenant.id));
  }

  detail(asker: PersonInTenant, runId: string): RunDetailView {
    return this.runs.get(asker.tenant.id, runId).detail;
  }

  logs(asker: PersonInTenant, runId: string, query: LogsQuery): RunLogView[] {
    return this.runs.logs(asker.tenant.id, runId, query);
  }

  // POST /api/tenants/:tenantId/runs/:id/cancel: the run cancelled, by RUN_TRANSITIONS, and its
  // Runner told.
  cancel(asker: PersonInTenant, runId: string): void {
    const located = { tenantId: asker.tenant.id, run: this.runs.get(asker.tenant.id, runId) };
    this.runs.moved(located, 'cancelled', (detail) =>
      this.builders.endedOf(detail, { status: 'cancelled', error: null, at: this.world.now() }),
    );
    this.runnerEvents.push(located.run.ownerUserId, {
      type: RUNNER_EVENTS.cancel,
      data: { runId: located.run.detail.id },
    });
  }

  triages(asker: PersonInTenant, query: ListTriagesQuery): PageOf<TriageRunView> {
    const page = this.runs.triages(asker.tenant.id, query.before, query.limit);
    return { items: page.items.map((run) => this.builders.triageOf(run.detail)), next: page.next };
  }

  // DELETE /api/tenants/:tenantId/triages/:id: removed from the Triage page, its log gone.
  removeTriage(asker: PersonInTenant, runId: string): void {
    const run = this.runs.get(asker.tenant.id, runId);
    this.runs.rewritten(
      { tenantId: asker.tenant.id, run },
      this.builders.removedOf(run.detail, this.world.now()),
      [],
    );
  }
}
