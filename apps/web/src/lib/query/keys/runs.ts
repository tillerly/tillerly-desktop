import { inTenant } from '@/lib/query/tenant-key';
import type { ListRunsQuery } from '@tillerly/contracts/runs/views/views.types';

// The sessions beside one, as the list asks GET /api/runs for them: those of a plan, a ticket or a
// project's triages (RunScope, features/runs/run-scope.ts).
export type ScopeQuery = Pick<ListRunsQuery, 'planId' | 'ticketKey' | 'projectId' | 'actorType'>;

// The query keys of the sessions: all of them, their costs, the Agents of Work, the sessions beside
// one, a session and its log.
//
// Every key written whole, under 'runs' (the no-spread rule), in the tenant shown.
export const runKeys = {
  get all() {
    return inTenant(['runs']);
  },
  get costs() {
    return inTenant(['runs', 'costs']);
  },
  // The viewer's own sessions running and queued: the Agents of Work.
  get mineActive() {
    return inTenant(['runs', 'mine', 'active']);
  },
  // The sessions beside one in the sidebar: of its plan, its ticket or its project's triages.
  scope: (query: ScopeQuery) => inTenant(['runs', 'scope', query]),
  detail: (id: string) => inTenant(['runs', 'detail', id]),
  // The log of a session, under its detail: read while it is live, and once more when it has ended
  // (two entries, the second continuing from the first: useRunLog).
  log: (id: string, live: boolean) => inTenant(['runs', 'detail', id, 'log', { live }]),
};
