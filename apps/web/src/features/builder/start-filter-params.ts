import { FILTER_ANY, SPRINT_BACKLOG } from './start-filter-values';

// The filters of Start Workflow live in the URL (patterns.md, Filtering): a reload or a link
// shows the same tickets, and the ticket chosen keeps them. A parameter left out is the filter off.

export interface StartFilters {
  // Searched in the key and the summary.
  search: string;
  // The key of a code host (GitHub, Bitbucket…): the tickets of its repositories.
  codeHost: string;
  // A sprint's id, the backlog, or every sprint.
  sprint: string;
  // The repositories unchecked: a repository read later is listed, checked.
  hidden: string[];
}

export const FILTER_PARAM: Record<keyof StartFilters, string> = {
  search: 'q',
  codeHost: 'codeHost',
  sprint: 'sprint',
  hidden: 'hide',
};

// A sprint is named by its tracker's numeric id, or one of the fixed values; anything else, an old
// link's 'active' included, is every sprint.
const SPRINT_ID = /^\d+$/;

const sprintOf = (value: string | null): string =>
  value !== null && (SPRINT_ID.test(value) || value === SPRINT_BACKLOG) ? value : FILTER_ANY;

export const startFiltersOf = (params: URLSearchParams): StartFilters => ({
  search: params.get(FILTER_PARAM.search) ?? '',
  codeHost: params.get(FILTER_PARAM.codeHost) ?? FILTER_ANY,
  sprint: sprintOf(params.get(FILTER_PARAM.sprint)),
  hidden: params.getAll(FILTER_PARAM.hidden),
});

// One parameter written, or left out at its value off.
const withParam = (params: URLSearchParams, name: string, value: string, off: string) => {
  const next = new URLSearchParams(params);
  next.delete(name);
  if (value !== off) {
    next.set(name, value);
  }
  return next;
};

// An empty search is left out.
export const withSearch = (params: URLSearchParams, search: string): URLSearchParams =>
  withParam(params, FILTER_PARAM.search, search.trim() === '' ? '' : search, '');

export const withCodeHost = (params: URLSearchParams, codeHost: string): URLSearchParams =>
  withParam(params, FILTER_PARAM.codeHost, codeHost, FILTER_ANY);

export const withSprint = (params: URLSearchParams, sprint: string): URLSearchParams =>
  withParam(params, FILTER_PARAM.sprint, sprint, FILTER_ANY);

// A repository checked or unchecked: the others keep their place.
export const withRepositoryShown = (
  params: URLSearchParams,
  id: string,
  shown: boolean,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  const hidden = params.getAll(FILTER_PARAM.hidden).filter((value) => value !== id);
  next.delete(FILTER_PARAM.hidden);
  hidden.concat(shown ? [] : [id]).forEach((value) => next.append(FILTER_PARAM.hidden, value));
  return next;
};

// Clear filters: every ticket listed, whatever its repository, code host and sprint.
export const clearedFilters = (params: URLSearchParams): URLSearchParams => {
  const next = new URLSearchParams(params);
  Object.values(FILTER_PARAM).forEach((name) => next.delete(name));
  return next;
};

// Whether any filter or the search narrows the list.
export const isFiltered = (filters: StartFilters): boolean =>
  filters.search.trim() !== '' ||
  filters.codeHost !== FILTER_ANY ||
  filters.sprint !== FILTER_ANY ||
  filters.hidden.length > 0;
