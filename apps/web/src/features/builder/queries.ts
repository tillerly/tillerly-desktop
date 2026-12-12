import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type {
  BuilderTicketStatus,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { actorKeys } from '@/features/actors';
import { deliveryKeys } from '@/features/delivery';
import { overviewKeys } from '@/features/overview';
import { planKeys } from '@/features/plans';
import { runKeys } from '@/features/runs';
import { LIVE_MS, REMOTE_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import {
  cancelBuilderTicket,
  getBuilderTicket,
  getProjectTickets,
  listBuilderTickets,
  qaDone,
  startBuilderTicket,
} from './api';
import { builderKeys } from './keys';

// The Builder's reads and writes: its tickets by status, read as often as the agents move them, the
// tickets of the projects every minute, one Builder ticket, and Start, QA done and Cancel with what
// each makes the dashboard read again.
//
// The Steps move while the agents work: read as often as the slots and the sessions.
export const useBuilderTickets = (status: BuilderTicketStatus) =>
  useQuery({
    queryKey: builderKeys.list(status),
    queryFn: () => listBuilderTickets(status),
    refetchInterval: LIVE_MS,
  });

// The lists of every status at once, by status: the one shown, and how many each holds, on its
// toggle. The same keys as useBuilderTickets, so they are read once.
export const useBuilderTicketLists = (): Record<
  BuilderTicketStatus,
  UseQueryResult<BuilderTicketView[]>
> => ({
  active: useBuilderTickets('active'),
  done: useBuilderTickets('done'),
  declined: useBuilderTickets('declined'),
});

// The tickets of the projects cost a search of each tracker's site: read every minute. Start
// Workflow's list and its filters in the sidebar share the read.
export const useProjectTickets = () =>
  useQuery({
    queryKey: builderKeys.projectTicketViews,
    queryFn: getProjectTickets,
    retry: false,
    refetchInterval: REMOTE_MS,
  });

export const useBuilderTicket = (id: string | null) =>
  useQuery({
    queryKey: builderKeys.detail(id ?? ''),
    queryFn: () => getBuilderTicket(id ?? ''),
    enabled: id !== null,
    refetchInterval: LIVE_MS,
  });

// Start puts a ticket of the projects in the Builder with its plan, and queues the planner's first turn:
// the Builder, the rows of the list (each carries its Builder ticket), the plans, the sessions, the
// slots and the Overview change.
export const useStartBuilderTicket = () =>
  useWrite(startBuilderTicket, [
    builderKeys.all,
    planKeys.all,
    runKeys.all,
    actorKeys.all,
    overviewKeys.all,
  ]);

// QA Done moves the ticket's Steps only.
export const useQaDone = () => useWrite(qaDone, [builderKeys.all]);

// A ticket cancelled leaves the Builder with its plan, and the rows of the list can start it again;
// its sessions stop, so the slots and the Overview change, and its resolvers' ticket is released.
// Its own detail is stopped, not read again, so the page never reads its 404.
export const useCancelBuilderTicket = () =>
  useWrite(
    cancelBuilderTicket,
    [builderKeys.all, planKeys.all, runKeys.all, actorKeys.all, overviewKeys.all, deliveryKeys.all],
    (id) => [builderKeys.detail(id)],
  );
