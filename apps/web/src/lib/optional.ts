// What only some cases have, named instead of a ternary: the dashboard's twin of the backend's
// OptionalUtils, which the web cannot import (a decorated class). A list's items are joined with
// `concat`; `fieldsWhen` is merged with a spread by the code written before the no-spread rule,
// and goes with the last of those merges.
//
// The value as a list: one item when it is there, none when it is null or undefined.
export const listOf = <T>(value: T | null | undefined): T[] =>
  value === null || value === undefined ? [] : [value];

// The items when the condition holds, none otherwise.
export const itemsWhen = <T>(holds: boolean, items: readonly T[]): T[] =>
  holds ? Array.from(items) : [];

// The fields when the condition holds, none otherwise.
export const fieldsWhen = <T extends object>(holds: boolean, fields: T): Partial<T> =>
  holds ? fields : {};
