import { i18n } from '@/lib/i18n/i18n';
import { readRepositoriesOf } from './project-tickets';
import { bySprintOrder, CLOSED_SPRINT } from './sprints';
import { FILTER_ANY, SPRINT_BACKLOG } from './start-filter-values';
import type { TrackerSprint } from '@tillerly/contracts/connectors/trackers/trackers.types';
import type { ProjectTicketView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// What the filters of Start Workflow offer in the sidebar, from the tickets listed: the code
// hosts, the repositories with how many tickets each reads, the sprints.

export interface FilterChoice {
  value: string;
  label: string;
}

// A repository as its checkbox offers it: how many of the tickets listed it reads (D132).
export interface RepositoryChoice {
  id: string;
  name: string;
  count: number;
}

// Every ticket, first in each filter of one value.
const allChoice = (): FilterChoice => ({
  value: FILTER_ANY,
  label: i18n.t('builder:start.filters.all'),
});

const backlogChoice = (): FilterChoice => ({
  value: SPRINT_BACKLOG,
  label: i18n.t('builder:start.filters.backlog'),
});

// One entry per id, in the order first met.
const uniqueBy = <T>(entries: [string, T][]): T[] => Array.from(new Map(entries).values());

const readOf = (tickets: readonly ProjectTicketView[]) => tickets.flatMap(readRepositoriesOf);

// Every code host, then those of the repositories that read a ticket listed, by the catalogue's names.
export const codeHostChoicesOf = (tickets: readonly ProjectTicketView[]): FilterChoice[] =>
  [allChoice()].concat(
    uniqueBy(
      readOf(tickets).flatMap((repository): [string, FilterChoice][] =>
        repository.codeHost
          ? [
              [
                repository.codeHost.key,
                { value: repository.codeHost.key, label: repository.codeHost.name },
              ],
            ]
          : [],
      ),
    ),
  );

// The code host filter is offered with more than one code host, or while one is chosen, so that it
// can be cleared.
export const showsCodeHostFilter = (choices: readonly FilterChoice[], codeHost: string): boolean =>
  choices.length > 2 || codeHost !== FILTER_ANY;

// The repositories that read a ticket listed, on the code host chosen, each with how many it reads.
export const repositoryChoicesOf = (
  tickets: readonly ProjectTicketView[],
  codeHost: string,
): RepositoryChoice[] => {
  const read = readOf(tickets).filter(
    (repository) => codeHost === FILTER_ANY || repository.codeHost?.key === codeHost,
  );
  return uniqueBy(
    read.map((repository): [string, typeof repository] => [repository.id, repository]),
  ).map((repository) => ({
    id: repository.id,
    name: repository.name,
    count: read.filter((each) => each.id === repository.id).length,
  }));
};

const openSprintsOf = (tickets: readonly ProjectTicketView[]): TrackerSprint[] =>
  uniqueBy(
    tickets
      .flatMap((ticket) => ticket.sprints)
      .filter((sprint) => sprint.state !== CLOSED_SPRINT)
      .map((sprint): [string, TrackerSprint] => [String(sprint.id), sprint]),
  ).sort(bySprintOrder);

// A board that plans in sprints: a ticket listed was in one. A Kanban board has no sprint filter and
// no sprint on its rows.
export const hasSprints = (tickets: readonly ProjectTicketView[]): boolean =>
  tickets.some((ticket) => ticket.sprints.length > 0);

// Every sprint, the active and the next ones by name, then the backlog (04-SCREENS.md). A closed
// sprint is not offered: its tickets are in the backlog.
export const sprintChoicesOf = (tickets: readonly ProjectTicketView[]): FilterChoice[] =>
  [allChoice()]
    .concat(
      openSprintsOf(tickets).map((sprint) => ({ value: String(sprint.id), label: sprint.name })),
    )
    .concat(backlogChoice());

// What a filter of one value says beside its name: the choice on, none while it is All.
export const chosenLabelOf = (choices: readonly FilterChoice[], value: string): string | null =>
  value === FILTER_ANY ? null : (choices.find((choice) => choice.value === value)?.label ?? null);

// How many of the repositories offered are unchecked.
export const hiddenCountOf = (
  choices: readonly RepositoryChoice[],
  hidden: readonly string[],
): number => choices.filter((choice) => hidden.includes(choice.id)).length;
