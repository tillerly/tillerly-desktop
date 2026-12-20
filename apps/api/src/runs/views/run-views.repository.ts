import type { Unnamed } from '../../tenancy/tenancy.types';
import type { PageSlice } from '../../common/common.interface';
import type { PageQuery } from '../../common/common.types';
import type { RunStatusOf } from '../runs.interface';
import type {
  ActiveTicketRun,
  BuilderTicketRunRefs,
  CostWindows,
  SpendQuery,
  SpendRow,
  LogsFilter,
  RunFilter,
  RunSpan,
  WaitingReason,
  TicketRunFact,
} from './views.interface';
import type { MemberFigure, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { SessionStopView } from '../../work/stops/stops.types';
import type { CostTotals, RunDetailView, RunLogView, RunView, TriageRunView } from './views.types';

// The runs as they are read after the fact: the pages of sessions and triages, one session and its
// log, what they cost, why a member's runs wait, when a project's last triage succeeded; and the
// removal of a triage from the Triage page.
export abstract class RunViewsRepository {
  // The sessions that finished in the window, counted in each group its member was in when they
  // finished, by period, bucket and agent, and over each period (Outcomes, D149): one statement,
  // grouped by PostgreSQL.
  abstract spendWithin(tenant: TenantRef, query: SpendQuery): Promise<SpendRow[]>;

  // Every session of those Builder tickets, whenever it ran (Outcomes).
  abstract ofBuilderTickets(
    tenant: TenantRef,
    refs: BuilderTicketRunRefs,
  ): Promise<TicketRunFact[]>;

  // The queued and running sessions of those Builder tickets, the first queued first: what their
  // Steps wait for (D219).
  abstract activeOfBuilderTickets(
    tenant: TenantRef,
    refs: BuilderTicketRunRefs,
  ): Promise<ActiveTicketRun[]>;

  // When those sessions started and ended (Outcomes' waits, D150).
  abstract spansOf(tenant: TenantRef, runIds: readonly string[]): Promise<RunSpan[]>;

  // Newest first, by pages.
  // The runs of the viewer's organization, or their own only (`mine`).
  abstract page(viewer: OwnerRef, filter: RunFilter): Promise<PageSlice<Unnamed<RunView>>>;

  // The triages shown on the Triage page, newest first: not deleted.
  abstract pageTriages(
    tenant: TenantRef,
    query: PageQuery,
  ): Promise<PageSlice<Unnamed<TriageRunView>>>;

  // Deletes a finished triage of its owner from the Triage page: its log lines go, its row stays with
  // its cost. 0 when it is not a shown triage, another member's, or still queued or running.
  abstract removeTriage(owner: OwnerRef, id: string, at: Date): Promise<number>;

  // The status and owner of a triage still shown; null when there is none.
  abstract findTriageStatus(tenant: TenantRef, id: string): Promise<RunStatusOf | null>;

  // Its view, with why it stopped as the service read it of its human action (D159).
  abstract findDetail(
    tenant: TenantRef,
    id: string,
    stop: SessionStopView | null,
  ): Promise<Unnamed<RunDetailView> | null>;

  // The log lines of a run of the organization: another's has none (D40).
  abstract logs(tenant: TenantRef, filter: LogsFilter): Promise<RunLogView[]>;

  abstract costTotals(tenant: TenantRef, windows: CostWindows): Promise<CostTotals>;

  // What each member's sessions cost that finished since then, in dollars.
  abstract costSinceOfMembers(tenant: TenantRef, since: Date): Promise<MemberFigure[]>;

  // The reasons the member's queued runs wait for, one per run, each with its code: only theirs, which
  // only they unblock (D70).
  abstract waitingReasons(owner: OwnerRef): Promise<WaitingReason[]>;

  // When the last successful session of an actor on a project started: what it read up to.
  abstract lastSucceededStart(actorId: string, projectId: string): Promise<Date | null>;
}
