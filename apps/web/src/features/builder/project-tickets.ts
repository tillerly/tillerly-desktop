import type {
  ProjectTicketRepository,
  ProjectTicketView,
  ProjectTicketsView,
  UnconfiguredProject,
  UnconfiguredReason,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { list } from '@tillerly/ui/lib/format/format';
import { TICKETS_KEYS, ticketsKeyOf, type TicketsKey } from '@/lib/tickets-key';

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
  // What their Tickets read their tickets in, for a reason whose sentence names it; null otherwise.
  word: TicketsKey | null;
  names: string;
  count: number;
}

// The reasons whose sentence names what the projects' Tickets read their tickets in: their projects
// are told apart by it, so that each sentence names the field of its own tracker.
const NAMES_THE_KEY: readonly UnconfiguredReason[] = ['readsNoTicket'];

const wordsOf = (reason: UnconfiguredReason): readonly (TicketsKey | null)[] =>
  NAMES_THE_KEY.includes(reason) ? TICKETS_KEYS : [null];

const wordOf = ({ reason, ticketsKey }: UnconfiguredProject): TicketsKey | null =>
  NAMES_THE_KEY.includes(reason) ? ticketsKeyOf(ticketsKey) : null;

// The enabled projects not read, by why — and by what their Tickets read their tickets in, when the
// sentence of the reason names it —: each group present, its projects named in a sentence, and how
// many.
export const unconfiguredOf = (view: ProjectTicketsView): UnconfiguredGroup[] =>
  UNCONFIGURED_REASONS.flatMap((reason) =>
    wordsOf(reason).map((word) => {
      const projects = view.unconfigured.filter(
        (project) => project.reason === reason && wordOf(project) === word,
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

// What the list of Start shows of the tickets read: nothing while a source was not read and none is
// listed — their notices above say why alone —; that nothing can start; that the filters hide every
// one; else the rows. The first rule that holds.
export type StartMatches = 'unread' | 'none' | 'noMatch' | 'rows';

interface MatchFacts {
  listed: number;
  visible: number;
  view: ProjectTicketsView;
}

const MATCH_RULES: readonly { holds: (facts: MatchFacts) => boolean; shows: StartMatches }[] = [
  { holds: ({ listed, view }) => listed === 0 && !isReadWhole(view), shows: 'unread' },
  { holds: ({ listed }) => listed === 0, shows: 'none' },
  { holds: ({ visible }) => visible === 0, shows: 'noMatch' },
];

export const matchesOf = (facts: MatchFacts): StartMatches =>
  MATCH_RULES.find(({ holds }) => holds(facts))?.shows ?? 'rows';
