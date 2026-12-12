import { describe, expect, test } from 'vitest';
import { FiltersUtils } from '../src/common/utils/filters.utils';
import type { ListFilter } from '../src/common/utils/filters.types';

// The filters of the fake's lists, as the API's queries name them.
//
// `FiltersUtils`: a query's value matched, one of an item's values held (a run's tickets), every
// filter of a list held.
const filters = new FiltersUtils();

// A run of the example, as far as a filter reads it.
interface FilteredRun {
  status: string;
  ticketKeys: readonly string[];
}

// A query of the runs' list, its names optional.
interface RunsQuery {
  status?: string;
  ticketKey?: string;
}

const RUN: FilteredRun = { status: 'running', ticketKeys: ['ACME-101', 'ACME-104'] };

const RUN_FILTERS: readonly ListFilter<FilteredRun, RunsQuery>[] = [
  (run, query) => filters.matches(query.status, run.status),
  (run, query) => filters.contains(query.ticketKey, run.ticketKeys),
];

describe('FiltersUtils: a list filtered as its query names it', () => {
  test.each([
    ['nothing named', {}, true],
    ['its status', { status: 'running' }, true],
    ['another status', { status: 'queued' }, false],
    ['one of its tickets', { ticketKey: 'ACME-104' }, true],
    ['a ticket it does not work on', { ticketKey: 'ACME-999' }, false],
    ['its status and one of its tickets', { status: 'running', ticketKey: 'ACME-101' }, true],
    ['its status and another ticket', { status: 'running', ticketKey: 'ACME-999' }, false],
  ])(
    'Given a query naming %s, then the run passes only when every filter holds',
    (_, query, passes) => {
      expect(filters.passes(RUN_FILTERS, RUN, query)).toBe(passes);
    },
  );
});
