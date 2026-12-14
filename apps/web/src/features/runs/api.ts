import { MAX_PAGE_SIZE } from '@tillerly/contracts/common/common.constants';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type {
  LogsQuery,
  CostTotals,
  RunDetailView,
  RunLogView,
  RunView,
} from '@tillerly/contracts/runs/views/views.types';
import { http, searchParams } from '@/lib/http/client';
import type { ScopeQuery } from '@/lib/query/keys/runs';
import type { Page } from '@tillerly/contracts/common/common.types';

// One function per endpoint of the runs the dashboard reads, typed by the contract: a session, its
// log, the viewer's active sessions, the sessions beside one, Stop or Cancel, the cost totals.
export const RUNS_PATH = '/runs';

export const getRun = (id: string) => http.get<RunDetailView>(`${RUNS_PATH}/${id}`);

export const getRunLogs = ({ id, query }: { id: string; query: Partial<LogsQuery> }) =>
  http.get<RunLogView[]>(`${RUNS_PATH}/${id}/logs${searchParams(query)}`);

// The viewer's own sessions in a status: one page as long as the API answers, which the
// sessions of one member's Runner never fill.
const listMyRuns = (status: RunStatus) =>
  http.get<Page<RunView>>(
    `${RUNS_PATH}${searchParams({ mine: true, status, limit: MAX_PAGE_SIZE })}`,
  );

// What the viewer's agents do now: their sessions running, then those queued.
export const listMyActiveRuns = async (): Promise<RunView[]> => {
  const [running, queued] = await Promise.all([listMyRuns('running'), listMyRuns('queued')]);
  return running.items.concat(queued.items);
};

// The sessions of a plan, a ticket or a project's triages, newest first, a page at a time.
export const listRuns = (query: ScopeQuery, before: string | undefined) =>
  http.get<Page<RunView>>(
    `${RUNS_PATH}${searchParams({
      planId: query.planId,
      ticketKey: query.ticketKey,
      projectId: query.projectId,
      actorType: query.actorType,
      before,
    })}`,
  );

export const cancelRun = (id: string) => http.post<void>(`${RUNS_PATH}/${id}/cancel`);

// What the sessions cost: today, in the last 7 and 30 days, and ever.
export const getCostTotals = () => http.get<CostTotals>(`${RUNS_PATH}/costs`);
