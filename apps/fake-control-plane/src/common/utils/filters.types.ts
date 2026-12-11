// One filter of a list, as its query names it: whether an item passes it. A list's filters are a
// table of them, every one held (FiltersUtils.passes).
export type ListFilter<Item, Query> = (item: Item, query: Query) => boolean;
