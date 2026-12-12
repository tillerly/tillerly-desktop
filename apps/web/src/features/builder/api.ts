import type {
  BuilderTicketStatus,
  StartBuilderTicketBody,
  BuilderTicketDetailView,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { http, searchParams } from '@/lib/http/client';
import type { ProjectTicketsView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

const BUILDER_TICKETS_PATH = '/builder-tickets';

// The Builder's requests to the API: the tickets of the projects, the Builder tickets by status and
// one by its id, Start, QA done and Cancel.
//
// The open tickets of the enabled projects, each read with its Tickets filter: a done one is never
// started.
export const getProjectTickets = () => http.get<ProjectTicketsView>('/project-tickets');

export const listBuilderTickets = (status: BuilderTicketStatus) =>
  http.get<BuilderTicketView[]>(`${BUILDER_TICKETS_PATH}${searchParams({ status })}`);

export const getBuilderTicket = (id: string) =>
  http.get<BuilderTicketDetailView>(`${BUILDER_TICKETS_PATH}/${id}`);

export const startBuilderTicket = (body: StartBuilderTicketBody) =>
  http.post<BuilderTicketDetailView>(BUILDER_TICKETS_PATH, body);

export const qaDone = (id: string) =>
  http.post<BuilderTicketDetailView>(`${BUILDER_TICKETS_PATH}/${id}/qa-done`);

export const cancelBuilderTicket = (id: string) =>
  http.delete<void>(`${BUILDER_TICKETS_PATH}/${id}`);
