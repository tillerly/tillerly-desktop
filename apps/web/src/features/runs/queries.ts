import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePagedQuery } from '@/lib/query/use-paged-query';
import { useWrite } from '@/lib/query/use-write';
import { restartStopped } from './restart';
import { FAST_MS, LIVE_MS, SLOW_MS, WATCHED_MS } from '@/lib/query/cadences';
import { cancelRun, getCostTotals, getRun, getRunLogs, listMyActiveRuns, listRuns } from './api';
import { runKeys } from '@/lib/query/keys/runs';
import { runSectionOf, type RunSection } from './run-section';
import type { RunScope } from './run-scope';
import { LOG_PAGE_SIZE, readLinesAfter } from './run-log';
import { isActive } from './run-status';
import type { RunDetailView, RunLogView } from '@tillerly/contracts/runs/views/views.types';

// A session queued or running is read every FAST_MS, so its page follows its status; a finished one
// does not change.
const runCadence = (data: RunDetailView | undefined): number | false =>
  data && isActive(data.status) ? FAST_MS : false;

// A session's read, the page's and the sidebar's alike: one key, one cadence.
const runOptions = (id: string, enabled: boolean) =>
  queryOptions({
    queryKey: runKeys.detail(id),
    queryFn: () => getRun(id),
    refetchInterval: (query) => runCadence(query.state.data),
    enabled,
  });

// The runs feature's server state: a session (every FAST_MS while it is active, not at all
// afterwards), its log, the sessions beside it, the viewer's active sessions, the cost totals, and
// Stop or Cancel with what it makes the dashboard read again.
export const useRun = (id: string) => useQuery(runOptions(id, true));

// No session: the key of a read never made.
const NO_RUN = '';

// The page a session's work belongs to (D218), once the session is read: what the sidebar lights on
// its page. The same read as the page's, so nothing more is asked; none off a session's page.
export const useRunSection = (id: string | null): RunSection | null => {
  const run = useQuery(runOptions(id ?? NO_RUN, id !== null)).data;
  return run === undefined ? null : runSectionOf(run);
};

// The lines of a session's log. Each read asks only for the lines after the ones already in the
// cache, page after page, and appends them: a long log is read once, not at every tick. TanStack
// Query keeps one read at a time (a tick while a read runs joins it). While the session is live it
// is read every WATCHED_MS; when it has ended, the log is read once more under the "ended" key,
// seeded with the live lines and stale from the start, so that its last lines (the result) arrive.
export const useRunLog = ({ id, live }: { id: string; live: boolean }) => {
  const client = useQueryClient();
  return useQuery({
    queryKey: runKeys.log(id, live),
    // The lines in the cache are where the read starts from: none on the first read.
    queryFn: ({ client: cache, queryKey }) =>
      readLinesAfter({
        lines: cache.getQueryData<RunLogView[]>(queryKey) ?? [],
        readPage: (afterSeq) => getRunLogs({ id, query: { afterSeq, limit: LOG_PAGE_SIZE } }),
      }),
    initialData: () =>
      live ? undefined : client.getQueryData<RunLogView[]>(runKeys.log(id, true)),
    initialDataUpdatedAt: 0,
    refetchInterval: live ? WATCHED_MS : false,
  });
};

// The sessions beside one in the sidebar, by pages, followed as Work's are; none read for a
// session of no plan, ticket or triage.
const NO_SCOPE = {};

export const useScopeRuns = (scope: RunScope | null) =>
  usePagedQuery({
    queryKey: runKeys.scope(scope?.query ?? NO_SCOPE),
    readPage: (before) => listRuns(scope?.query ?? NO_SCOPE, before),
    enabled: scope !== null,
  });

// A session cancelled frees its slot, and whatever it worked on: a ticket, a planned ticket, a
// plan's turn.
export const useCancelRun = () => useWrite(cancelRun, ['session', 'ticket']);

// What the viewer's agents do now, followed as the pages of Work are.
export const useMyActiveRuns = () =>
  useQuery({ queryKey: runKeys.mineActive, queryFn: listMyActiveRuns, refetchInterval: LIVE_MS });

// The cost totals grow as sessions end: read every 15 s, like the other pages of Settings.
export const useCostTotals = () =>
  useQuery({ queryKey: runKeys.costs, queryFn: getCostTotals, refetchInterval: SLOW_MS });

// What a session stopped on started again, once its person allowed what it was refused (D206): a resolver
// session queued, on a ticket it held or a planned one.
export const useRestartStopped = () =>
  useWrite(restartStopped, ['ticket', 'project', 'plan', 'session']);
