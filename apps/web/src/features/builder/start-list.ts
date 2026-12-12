import { i18n } from '@/lib/i18n/i18n';
import { builderStartOf, startableFirst, type BuilderStart } from './builder-start';
import { readRepositoriesOf } from './project-tickets';
import { isInBacklog } from './sprints';
import type { StartFilters } from './start-filter-params';
import { FILTER_ANY, SPRINT_BACKLOG } from './start-filter-values';
import type {
  ProjectTicketsView,
  ProjectTicketView,
  SiteAccount,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// The list of Start Workflow: the tickets read from the trackers, those already in the Builder
// and the epics left out (04-SCREENS.md), those that can start first; then the filters of the URL,
// applied in the browser.

// The list of Start Workflow: the tickets read from the trackers, those already in the Builder and
// the epics left out (04-SCREENS.md), those that can start first, then the filters of the URL
// applied in the browser.
//
// The rows shown at first, and added by each Load more.
export const START_PAGE_SIZE = 25;

// What the list leaves out: a ticket in the Builder is reached from the Builder's list, an epic is
// never started.
const isListedStart = (start: BuilderStart): boolean =>
  start.kind === 'startable' || (start.kind === 'blocked' && start.reason !== 'epic');

const isListed = (ticket: ProjectTicketView, accounts: readonly SiteAccount[]): boolean =>
  isListedStart(builderStartOf(ticket, accounts));

// Every ticket the list can show, those that can start first: what "of M" counts.
export const listedOf = ({ tickets, accounts }: ProjectTicketsView): ProjectTicketView[] =>
  startableFirst(
    tickets.filter((ticket) => isListed(ticket, accounts)),
    accounts,
  );

const matchesSearch = (ticket: ProjectTicketView, search: string): boolean => {
  const needle = search.trim().toLowerCase();
  return [ticket.key, ticket.summary].some((value) => value.toLowerCase().includes(needle));
};

// The code host of the repositories whose Tickets filter reads the ticket (D132).
const matchesCodeHost = (ticket: ProjectTicketView, codeHost: string): boolean =>
  codeHost === FILTER_ANY ||
  readRepositoriesOf(ticket).some((repository) => repository.codeHost?.key === codeHost);

// A ticket is hidden once every repository that reads it is unchecked; one no repository reads is
// never hidden by them.
const matchesRepositories = (ticket: ProjectTicketView, hidden: readonly string[]): boolean => {
  const read = readRepositoriesOf(ticket);
  return read.length === 0 || read.some((repository) => !hidden.includes(repository.id));
};

// The sprint filter's fixed values; any other value is a sprint's id. The backlog, as on the board:
// in no active or future sprint.
const SPRINT_MATCH: ReadonlyMap<string, (ticket: ProjectTicketView) => boolean> = new Map([
  [FILTER_ANY, () => true],
  [SPRINT_BACKLOG, isInBacklog],
]);

const matchesSprint = (ticket: ProjectTicketView, sprint: string): boolean =>
  (
    SPRINT_MATCH.get(sprint) ??
    ((candidate: ProjectTicketView) => candidate.sprints.some((each) => String(each.id) === sprint))
  )(ticket);

// The tickets listed that every filter lets through, in the list's order.
export const visibleOf = (
  listed: readonly ProjectTicketView[],
  filters: StartFilters,
): ProjectTicketView[] =>
  listed.filter(
    (ticket) =>
      matchesSearch(ticket, filters.search) &&
      matchesCodeHost(ticket, filters.codeHost) &&
      matchesRepositories(ticket, filters.hidden) &&
      matchesSprint(ticket, filters.sprint),
  );

// The repository a row names: the first that reads it, else the first it can start in.
export const repositoryNameOf = (ticket: ProjectTicketView): string =>
  (readRepositoriesOf(ticket).at(0) ?? ticket.repositories.at(0))?.name ?? i18n.t('ui:none');

// The sprint a row names: the one it is in now, else the backlog; nothing on a board without sprints.
export const sprintNameOf = (ticket: ProjectTicketView, withSprints: boolean): string => {
  if (!withSprints) {
    return '';
  }
  if (ticket.sprint === null || isInBacklog(ticket)) {
    return i18n.t('builder:start.filters.backlog');
  }
  return ticket.sprint.name;
};

// The ticket chosen in the URL, among those listed; none when it is not (in the Builder now, or no
// longer read).
export const chosenOf = (
  listed: readonly ProjectTicketView[],
  key: string | null,
): ProjectTicketView | null => listed.find((ticket) => ticket.key === key) ?? null;
