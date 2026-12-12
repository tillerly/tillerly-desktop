import type {
  AdrDraftBody,
  DomainTermBody,
  TicketDraftBody,
} from '@tillerly/contracts/plans/drafts/drafts.types';
import type {
  CreatePlanBody,
  MessageBody,
  PlanEpicsQuery,
  UpdatePlanBody,
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanEpicsView,
  PlanSummaryView,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';
import type { PublishPlanBody } from '@tillerly/contracts/plans/publishing/publishing.types';
import type { ReassignBody, PlanAssigneesView } from '@tillerly/contracts/reassign/reassign.types';
import { http, searchParams } from '@/lib/http/client';
import type { Page } from '@tillerly/contracts/common/common.types';

const PLANS_PATH = '/plans';

const planPath = (id: string) => `${PLANS_PATH}/${id}`;

// The requests of Planning: the plans and the open epics, a plan and its messages, its ticket and
// ADR drafts and domain terms, publish, implement, and Reassign.
//
// The plans, the last updated first, one page before the cursor given (usePagedQuery reads them).
export const listPlans = (before: string | undefined) =>
  http.get<Page<PlanSummaryView>>(`${PLANS_PATH}${searchParams({ before })}`);

// The open epics of the repositories' trackers, narrowed by words of their title.
export const getPlanEpics = ({ projectIds, search }: PlanEpicsQuery) =>
  http.get<PlanEpicsView>(
    `${PLANS_PATH}/epics${searchParams({ projectIds: projectIds.join(','), search })}`,
  );

export const getPlan = (id: string) => http.get<PlanDetailView>(planPath(id));

export const createPlan = (body: CreatePlanBody) => http.post<PlanDetailView>(PLANS_PATH, body);

export const updatePlan = ({ id, body }: { id: string; body: UpdatePlanBody }) =>
  http.patch<PlanDetailView>(planPath(id), body);

export const deletePlan = (id: string) => http.delete<void>(planPath(id));

export const sendPlanMessage = ({ id, body }: { id: string; body: MessageBody }) =>
  http.post<PlanDetailView>(`${planPath(id)}/messages`, body);

export const addTicketDraft = ({ planId, body }: { planId: string; body: TicketDraftBody }) =>
  http.post<PlanTicketView>(`${planPath(planId)}/tickets`, body);

export const updateTicketDraft = ({
  planId,
  id,
  body,
}: {
  planId: string;
  id: string;
  body: TicketDraftBody;
}) => http.patch<PlanTicketView>(`${planPath(planId)}/tickets/${id}`, body);

export const deleteTicketDraft = ({ planId, id }: { planId: string; id: string }) =>
  http.delete<void>(`${planPath(planId)}/tickets/${id}`);

export const implementTicket = ({ planId, ticketId }: { planId: string; ticketId: string }) =>
  http.post<void>(`${planPath(planId)}/tickets/${ticketId}/implement`);

export const addAdrDraft = ({ planId, body }: { planId: string; body: AdrDraftBody }) =>
  http.post<PlanAdrView>(`${planPath(planId)}/adrs`, body);

export const updateAdrDraft = ({
  planId,
  id,
  body,
}: {
  planId: string;
  id: string;
  body: AdrDraftBody;
}) => http.patch<PlanAdrView>(`${planPath(planId)}/adrs/${id}`, body);

export const deleteAdrDraft = ({ planId, id }: { planId: string; id: string }) =>
  http.delete<void>(`${planPath(planId)}/adrs/${id}`);

export const addDomainTerm = ({ planId, body }: { planId: string; body: DomainTermBody }) =>
  http.post<PlanDomainTermView>(`${planPath(planId)}/domain-terms`, body);

export const updateDomainTerm = ({
  planId,
  id,
  body,
}: {
  planId: string;
  id: string;
  body: DomainTermBody;
}) => http.patch<PlanDomainTermView>(`${planPath(planId)}/domain-terms/${id}`, body);

export const deleteDomainTerm = ({ planId, id }: { planId: string; id: string }) =>
  http.delete<void>(`${planPath(planId)}/domain-terms/${id}`);

export const publishPlan = ({ id, body }: { id: string; body: PublishPlanBody }) =>
  http.post<void>(`${planPath(id)}/publish`, body);

export const implementPlan = (id: string) => http.post<void>(`${planPath(id)}/implement`);

// A draft is created when it has no id yet, and replaced when it has one.
export const saveTicketDraft = ({
  planId,
  id,
  body,
}: {
  planId: string;
  id?: string;
  body: TicketDraftBody;
}) => (id ? updateTicketDraft({ planId, id, body }) : addTicketDraft({ planId, body }));

export const saveAdrDraft = ({
  planId,
  id,
  body,
}: {
  planId: string;
  id?: string;
  body: AdrDraftBody;
}) => (id ? updateAdrDraft({ planId, id, body }) : addAdrDraft({ planId, body }));

export const saveDomainTerm = ({
  planId,
  id,
  body,
}: {
  planId: string;
  id?: string;
  body: DomainTermBody;
}) => (id ? updateDomainTerm({ planId, id, body }) : addDomainTerm({ planId, body }));

export const getPlanAssignees = (id: string) =>
  http.get<PlanAssigneesView>(`${planPath(id)}/assignees`);

export const reassignPlan = ({ id, body }: { id: string; body: ReassignBody }) =>
  http.post<void>(`${planPath(id)}/reassign`, body);
