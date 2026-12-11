import { PAGE_SIZE } from '@tillerly/contracts/common/common.constants';
import type {
  ListRunsQuery,
  LogsQuery,
  RunDetailView,
  RunLogView,
} from '@tillerly/contracts/runs/views/views.types';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { ListFilter } from '../common/utils/filters.types';
import type { FiltersUtils } from '../common/utils/filters.utils';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { TenantStore } from '../world/tenant.store';
import type { AcmeWorld } from '../world/acme-world';
import type { PersonInTenant } from '../world/world.interface';
import { RUN_NOT_FOUND, RUN_TRANSITIONS } from './runs.constants';
import type { FakeRun, LocatedRun, RunsState } from './runs.interface';
import type { PageOf } from './runs.types';

// The runs of each tenant (D172): the example's, and those the dashboard queued. A run's status
// moves by RUN_TRANSITIONS alone — queued, running, then how it ended —; a report that would move
// it otherwise is refused as a run the Runner does not hold.
export class RunsService {
  // What each filter of GET /api/tenants/:tenantId/runs keeps (listRunsQuerySchema), by the query's
  // name.
  private readonly filters: readonly ListFilter<FakeRun, ListRunsQuery>[] = [
    (run, query) => this.lists.matches(query.actorType, run.detail.actorType),
    (run, query) => this.lists.matches(query.projectId, run.detail.projectId),
    (run, query) => this.lists.matches(query.planId, run.detail.planId),
    (run, query) => this.lists.matches(query.status, run.detail.status),
    (run, query) => this.lists.matches(query.slot, run.detail.slot),
    (run, query) => this.lists.contains(query.ticketKey, run.detail.ticketKeys),
  ];

  constructor(
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<RunsState>,
    private readonly lists: FiltersUtils,
  ) {}

  // GET /api/tenants/:tenantId/runs: newest first, a page at a time; `mine` keeps the asker's own.
  page(asker: PersonInTenant, query: ListRunsQuery): PageOf<FakeRun> {
    const kept = this.newestFirst(asker.tenant.id).filter(
      (run) =>
        this.lists.passes(this.filters, run, query) &&
        (query.mine !== true || run.ownerUserId === asker.user.id),
    );
    return this.pageOf(kept, query.before, query.limit);
  }

  triages(
    tenantId: string,
    before: string | undefined,
    limit: number | undefined,
  ): PageOf<FakeRun> {
    const triages = this.newestFirst(tenantId).filter(
      (run) => run.detail.actorType === 'triage' && run.detail.removedAt === null,
    );
    return this.pageOf(triages, before, limit);
  }

  all(tenantId: string): readonly FakeRun[] {
    return this.store.of(tenantId).runs;
  }

  get(tenantId: string, runId: string): FakeRun {
    const run = this.store.of(tenantId).runs.find((candidate) => candidate.detail.id === runId);
    if (run === undefined) throw this.notFound(runId);
    return run;
  }

  logs(tenantId: string, runId: string, query: LogsQuery): RunLogView[] {
    return this.get(tenantId, runId)
      .logs.filter((line) => line.seq > query.afterSeq)
      .slice(0, query.limit);
  }

  add(tenantId: string, run: FakeRun): void {
    const state = this.store.of(tenantId);
    state.runs = state.runs.concat(run);
  }

  // A run of a person's, among their tenants: what their Runner reports and their session's calls
  // name. Another person's run is not found.
  located(userId: string, runId: string): LocatedRun {
    for (const tenant of this.world.tenantsOf(userId)) {
      const run = this.store.of(tenant.id).runs.find((candidate) => candidate.detail.id === runId);
      if (run?.ownerUserId === userId) return { tenantId: tenant.id, run };
    }
    throw this.notFound(runId);
  }

  // The run of a person's whose session calls the /mcp relay with this token (D94); none for a
  // token no run of theirs was given.
  byRunToken(userId: string, runToken: string): LocatedRun | undefined {
    return this.world
      .tenantsOf(userId)
      .flatMap((tenant) =>
        this.store
          .of(tenant.id)
          .runs.filter((run) => run.ownerUserId === userId && run.runToken === runToken)
          .map((run) => ({ tenantId: tenant.id, run })),
      )
      .find((located) => located.run.runToken !== null && runToken !== '');
  }

  // The runs of a person waiting for their Runner, oldest first: dispatched at its hello.
  queuedOf(userId: string): LocatedRun[] {
    return this.world.tenantsOf(userId).flatMap((tenant) =>
      this.store
        .of(tenant.id)
        .runs.filter((run) => run.ownerUserId === userId && run.detail.status === 'queued')
        .map((run) => ({ tenantId: tenant.id, run })),
    );
  }

  // A run whose status moves, by RUN_TRANSITIONS: its page as `change` writes it.
  moved(
    located: LocatedRun,
    to: RunStatus,
    change: (detail: RunDetailView) => RunDetailView,
  ): void {
    if (!RUN_TRANSITIONS[located.run.detail.status].includes(to)) {
      throw this.notFound(located.run.detail.id);
    }
    this.replace(located, change(located.run.detail), located.run.logs);
  }

  // A run's page rewritten where its status does not move: its log, its harness's start.
  rewritten(located: LocatedRun, detail: RunDetailView, logs: RunLogView[]): void {
    this.replace(located, detail, logs);
  }

  private replace(located: LocatedRun, detail: RunDetailView, logs: RunLogView[]): void {
    const state = this.store.of(located.tenantId);
    state.runs = state.runs.map((run) =>
      run.detail.id === detail.id
        ? {
            detail,
            logs,
            ownerUserId: run.ownerUserId,
            runToken: run.runToken,
            prompt: run.prompt,
          }
        : run,
    );
  }

  private newestFirst(tenantId: string): FakeRun[] {
    return Array.from(this.store.of(tenantId).runs).sort((first, second) =>
      second.detail.queuedAt.localeCompare(first.detail.queuedAt),
    );
  }

  // A page after the run `before` names: its items, and the last one's id when more follow.
  private pageOf(
    runs: readonly FakeRun[],
    before: string | undefined,
    limit: number | undefined,
  ): PageOf<FakeRun> {
    const start = before === undefined ? 0 : runs.findIndex((run) => run.detail.id === before) + 1;
    const size = limit ?? PAGE_SIZE;
    const items = runs.slice(start, start + size);
    const more = start + size < runs.length;
    return { items, next: more ? (items.at(-1)?.detail.id ?? null) : null };
  }

  private notFound(runId: string): FakeRefusal {
    return new FakeRefusal(STATUS.notFound, RUN_NOT_FOUND, `Run ${runId} not found`);
  }
}
