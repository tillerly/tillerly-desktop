import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { actorKeys } from '@/features/actors';
import { deliveryKeys } from '@/features/delivery';
import { overviewKeys } from '@/features/overview';
import { runKeys } from '@/features/runs';
import { builderKeys } from '@/features/builder';
import { LIVE_MS, READ_ON_OPEN, REMOTE_MS, WATCHED_MS } from '@/lib/query/cadences';
import { usePagedQuery } from '@/lib/query/use-paged-query';
import { useWrite } from '@/lib/query/use-write';
import {
  createPlan,
  deleteAdrDraft,
  deleteDomainTerm,
  deletePlan,
  deleteTicketDraft,
  getPlan,
  getPlanAssignees,
  getPlanEpics,
  implementPlan,
  implementTicket,
  listPlans,
  publishPlan,
  reassignPlan,
  saveAdrDraft,
  saveDomainTerm,
  saveTicketDraft,
  sendPlanMessage,
  updatePlan,
} from './api';
import { planKeys } from './keys';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// While the planner answers or the publisher publishes, the plan is read every WATCHED_MS.
const planCadence = (data: PlanDetailView | undefined): number =>
  data?.activeRun ? WATCHED_MS : LIVE_MS;

// The server state of Planning: the plans by pages, a plan read again while a session works on it,
// its open epics and who can take it, and every write with what it makes read again.
//
// The plans by pages (D122): every page loaded is read again while live.
export const usePlans = () => usePagedQuery({ queryKey: planKeys.list, readPage: listPlans });

export const usePlan = (id: string) =>
  useQuery({
    queryKey: planKeys.detail(id),
    queryFn: () => getPlan(id),
    refetchInterval: (query) => planCadence(query.state.data),
  });

// The open epics a plan's epic is chosen from: a call to each tracker, so read while the list is
// open and with repositories, kept a minute; the previous answer stays while a search is typed.
export const usePlanEpics = ({ projectIds, search }: { projectIds: string[]; search: string }) =>
  useQuery({
    queryKey: planKeys.epics(projectIds, search),
    queryFn: () => getPlanEpics({ projectIds, search }),
    enabled: projectIds.length > 0,
    staleTime: REMOTE_MS,
    placeholderData: keepPreviousData,
    retry: false,
  });

// Who can take a plan, read by its open dialog of Reassign and never polled: it is the API's
// rule, with the Runners and the repositories as they are when it opens.
export const usePlanAssignees = (id: string) =>
  useQuery({
    queryKey: planKeys.assignees(id),
    queryFn: () => getPlanAssignees(id),
    ...READ_ON_OPEN,
  });

// An ADR or a domain term changes only the plan.
const draftWrite = () => [planKeys.all];

// A ticket draft changes its plan and the Builder's list of the projects' tickets (the plan of a
// ticket); saving a published ticket that lost a published blocker adds a human action (remove the link on the tracker),
// which the Work page, the sidebar and the overview count.
const ticketWrite = () => [
  planKeys.all,
  builderKeys.projectTicketViews,
  deliveryKeys.all,
  overviewKeys.all,
];

// The plan's title is read by the Builder's list of the projects' tickets (the plan of a ticket) and
// by the sessions of the plan.
const planWrite = () => [planKeys.all, builderKeys.projectTicketViews, runKeys.all];

// A turn of the planner, a publication or an implementation is a session: the resolvers, the runs
// and the overview move; a published ticket becomes "of a plan" on the Builder's list.
const sessionWrite = () => [
  planKeys.all,
  runKeys.all,
  actorKeys.all,
  builderKeys.projectTicketViews,
  overviewKeys.all,
];

export const useCreatePlan = () => useWrite(createPlan, sessionWrite());

export const useUpdatePlan = () => useWrite(updatePlan, planWrite());

// The deleted plan's own page is left, not read again.
export const useDeletePlan = () =>
  useWrite(deletePlan, sessionWrite(), (id: string) => [planKeys.detail(id)]);

export const useSendPlanMessage = () => useWrite(sendPlanMessage, sessionWrite());

export const useSaveTicketDraft = () => useWrite(saveTicketDraft, ticketWrite());

export const useDeleteTicketDraft = () => useWrite(deleteTicketDraft, ticketWrite());

export const useSaveAdrDraft = () => useWrite(saveAdrDraft, draftWrite());

export const useDeleteAdrDraft = () => useWrite(deleteAdrDraft, draftWrite());

export const useSaveDomainTerm = () => useWrite(saveDomainTerm, draftWrite());

export const useDeleteDomainTerm = () => useWrite(deleteDomainTerm, draftWrite());

export const usePublishPlan = () => useWrite(publishPlan, sessionWrite());

export const useImplementPlan = () => useWrite(implementPlan, sessionWrite());

export const useImplementTicket = () => useWrite(implementTicket, sessionWrite());

// A Reassign moves the plan with everything open of it (D59): its Builder tickets, its resolvers'
// tickets and human actions (Work, the sidebar, the overview), its queued sessions. Who can take it,
// which its dialog read, is left: the dialog closes, and reads it again when it opens. Refused, the
// plan and who can take it are read again: a session started, a repository missing, the plan moved
// meanwhile are then on screen, under the refusal.
export const useReassignPlan = () =>
  useWrite(
    reassignPlan,
    [planKeys.all, builderKeys.all, deliveryKeys.all, runKeys.all, actorKeys.all, overviewKeys.all],
    ({ id }: { id: string }) => [planKeys.assignees(id)],
    ({ id }: { id: string }) => [planKeys.assignees(id), planKeys.detail(id)],
  );
