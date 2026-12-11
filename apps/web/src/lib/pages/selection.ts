interface WithId {
  id: string;
}

// The record a detail pane shows: the one the URL names, else none — while the list is read
// too —; the screen says which is shown without one.
export const listedOf = <T extends WithId>(id: string | null, list: readonly T[] = []): T | null =>
  list.find((item) => item.id === id) ?? null;

// Whether the URL names a record the list, once read, does not hold: gone, or never the viewer's. A
// form must not edit another under its URL: the page goes back to its list.
export const isUnlisted = <T extends WithId>(
  id: string | null,
  list: readonly T[] | undefined,
): boolean => id !== null && list !== undefined && listedOf(id, list) === null;
