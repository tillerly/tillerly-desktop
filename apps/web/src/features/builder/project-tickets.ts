import type {
  ProjectTicketRepository,
  ProjectTicketView,
  ProjectTicketsView,
  UnconfiguredReason,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { list } from '@tillerly/ui/lib/format/format';

// The panel lists the member's own tickets: those of the enabled projects, each read from its
// own ticket source (tracker, URL, project key, ticket label). An enabled project without a whole
// source is not read, and the panel names it.

// What the panel says of the tickets of the projects: whether no enabled project says where its
// tickets are, the projects whose filter reads a ticket (D132), and the enabled projects not read,
// grouped by why.
//
// Not one enabled project says where its tickets are: nothing was read, and nothing failed.
export const hasNoSource = (view: ProjectTicketsView): boolean =>
  view.queries.length === 0 && view.failures.length === 0;

// Why an enabled project lists no ticket, in the order the panel says it.
const UNCONFIGURED_REASONS: readonly UnconfiguredReason[] = [
  'noTickets',
  'noSite',
  'noTicketsKey',
  'badTicketsKey',
  'notRead',
  'readsNoTicket',
];

// The projects whose Tickets filter reads a ticket: what the Repository filter goes by. The others
// of its repositories are only where it can start (D132).
export const readRepositoriesOf = ({
  repositories,
}: Pick<ProjectTicketView, 'repositories'>): ProjectTicketRepository[] =>
  repositories.filter((repository) => repository.read);

export interface UnconfiguredGroup {
  reason: UnconfiguredReason;
  names: string;
  count: number;
}

// The enabled projects not read, by why: each reason present, its projects named in a sentence,
// and how many.
export const unconfiguredOf = (view: ProjectTicketsView): UnconfiguredGroup[] =>
  UNCONFIGURED_REASONS.map((reason) => {
    const projects = view.unconfigured.filter((project) => project.reason === reason);
    return { reason, names: list(projects.map((project) => project.name)), count: projects.length };
  }).filter((group) => group.count > 0);
