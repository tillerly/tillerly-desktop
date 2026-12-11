import { useProjects } from './queries';
import { ticketUrlIn, type ProjectTicketRef } from './ticket-links';

// The address of a ticket of a project, from the projects' settings once they are read. Read by
// delivery, plans and scope.
export const useTicketUrlOf = (): ((ticket: ProjectTicketRef) => string | null) => {
  const projects = useProjects().data;
  return (ticket) => ticketUrlIn(projects, ticket);
};
