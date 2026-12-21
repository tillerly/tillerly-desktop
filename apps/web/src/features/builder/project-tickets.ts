import type {
  ProjectTicketRepository,
  ProjectTicketView,
  ProjectTicketsView,
  UnconfiguredReason,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { list } from '@tillerly/ui/lib/format/format';
import { builder } from '@/lib/i18n/en/builder';
import { isKeyOf } from '@/lib/i18n/keys';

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

// What a project's Tickets read their tickets in, as its connector's plug-in names it; a project key
// for a connector a human added, or a word the bundle lacks.
export type TicketsKeyWord = keyof typeof builder.panel.ticketsKey;

const TICKETS_KEY_WORDS = Object.keys(builder.panel.ticketsKey) as TicketsKeyWord[];

export const ticketsKeyWordOf = (ticketsKey: string | null): TicketsKeyWord =>
  isKeyOf(builder.panel.ticketsKey, ticketsKey) ? ticketsKey : 'projectKey';

export interface UnconfiguredGroup {
  reason: UnconfiguredReason;
  // What their Tickets read their tickets in: the field their notice names.
  word: TicketsKeyWord;
  names: string;
  count: number;
}

// The enabled projects not read, by why and by what their Tickets read their tickets in: each pair
// present, its projects named in a sentence, and how many.
export const unconfiguredOf = (view: ProjectTicketsView): UnconfiguredGroup[] =>
  UNCONFIGURED_REASONS.flatMap((reason) =>
    TICKETS_KEY_WORDS.map((word) => {
      const projects = view.unconfigured.filter(
        (project) => project.reason === reason && ticketsKeyWordOf(project.ticketsKey) === word,
      );
      return {
        reason,
        word,
        names: list(projects.map((project) => project.name)),
        count: projects.length,
      };
    }),
  ).filter((group) => group.count > 0);

// Whether every source was read and none failed: only then does an empty list mean nothing can
// start. With a failure, or a project not read, what was not read is said alone.
export const isReadWhole = (view: ProjectTicketsView): boolean =>
  view.failures.length === 0 && view.unconfigured.length === 0;
