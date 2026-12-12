import { ticketUrl } from '@/lib/external-links';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// A ticket of a project as a link knows it, and the address of its page on the site of the
// project's Tickets connector: none until the projects are read.
//
// A ticket of a project, as a link knows it: the project it belongs to and its key.
export interface ProjectTicketRef {
  projectId: string;
  key: string | null;
}

// Where a ticket of a project is: the page of a ticket the API answered for the site of its Tickets
// connector. Until the projects are read, or for a project without its tickets, none: the key shows
// as text.
export const ticketUrlIn = (
  projects: readonly ProjectView[] | undefined,
  { projectId, key }: ProjectTicketRef,
): string | null => {
  const tickets = projects?.find((candidate) => candidate.id === projectId)?.connectors.tickets;
  return ticketUrl({ ticketUrlTemplate: tickets?.ticketUrlTemplate, key });
};
