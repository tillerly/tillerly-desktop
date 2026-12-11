import type { ListFilter } from './filters.types';

// The filters of a list as the API's queries name them: a value a query names, or every item when it
// names none — the item's value equal to it, or among its values —; and a list's table of filters,
// every one held.
export class FiltersUtils {
  // Whether an item's value passes the value the query names: any, when it names none.
  matches<Value>(named: Value | undefined, value: Value): boolean {
    return named === undefined || value === named;
  }

  // Whether an item's values hold the value the query names: any, when it names none (a run's
  // tickets).
  contains<Value>(named: Value | undefined, values: readonly Value[]): boolean {
    return named === undefined || values.includes(named);
  }

  passes<Item, Query>(
    filters: readonly ListFilter<Item, Query>[],
    item: Item,
    query: Query,
  ): boolean {
    return filters.every((passes) => passes(item, query));
  }
}
