import { useQuery } from '@tanstack/react-query';
import type { WriteEffect } from '@/lib/query/effects';
import { TICKET_RESUMED } from '@/features/tickets';
import { LIVE_MS } from '@/lib/query/cadences';
import { usePagedQuery } from '@/lib/query/use-paged-query';
import { useWrite } from '@/lib/query/use-write';
import {
  answerHumanAction,
  deleteTicket,
  getTicket,
  listDoneHumanActions,
  listOpenHumanActions,
  setHumanActionDone,
  updateTicket,
} from './api';
import type { OpenHumanActionsFilter } from '@/lib/query/keys/delivery';
import { deliveryKeys } from '@/lib/query/keys/delivery';

// The reads and writes of Work: the open and the done human actions, one answered or marked done,
// and a resolvers' ticket read while its menu is open, corrected, resumed or no longer tracked.
//
// A resolvers' ticket, read while its menu is open: the status it offers to correct is its own now.
export const useTicket = (id: string, enabled: boolean) =>
  useQuery({ queryKey: deliveryKeys.ticket(id), queryFn: () => getTicket(id), enabled });

export const useOpenHumanActions = (filter: OpenHumanActionsFilter = {}) =>
  useQuery({
    queryKey: deliveryKeys.openHumanActions(filter),
    queryFn: () => listOpenHumanActions(filter),
    select: (page) => page.items,
    refetchInterval: LIVE_MS,
  });

export const useDoneHumanActions = (enabled: boolean) =>
  usePagedQuery({
    queryKey: deliveryKeys.doneHumanActions,
    readPage: listDoneHumanActions,
    enabled,
  });

// A ticket's status is what a resolver works on, what a planned ticket becomes, the Steps of its
// Builder ticket (and what Resume starts there), and the open tickets a project counts.
const TICKET_WRITE: readonly WriteEffect[] = ['ticket', 'project'];

export const useUpdateTicket = () => useWrite(updateTicket, TICKET_WRITE);

export const useDeleteTicket = () => useWrite(deleteTicket, TICKET_WRITE);

// Answering a stopped session's questions closes its item and resumes its ticket (D159): a ticket's
// write that queues a resolver session, as Resume.
export const useAnswerHumanAction = () => useWrite(answerHumanAction, TICKET_RESUMED);

// The open human actions are the badge of Work, a slot's state, an alert and a project's count.
export const useSetHumanActionDone = () => useWrite(setHumanActionDone, ['humanAction']);
