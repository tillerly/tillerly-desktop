import type { Namespace, ParseKeys } from 'i18next';

// The keys of one group of a namespace of the bundle ('plans', 'list.columns'): a table of one group
// types the values its sentences take, and a key of another group does not compile in it.
export type GroupKey<NS extends Namespace, G extends string> = Extract<
  ParseKeys<NS>,
  `${G}.${string}`
>;

// Whether a group of the English bundle — whose keys every language has — has words under a key the
// API names: a string of the catalogue. A key it lacks, a plug-in newer than the dashboard,
// has none.
export const isKeyOf = <T extends object>(
  words: T,
  key: string | null,
): key is Extract<keyof T, string> => key !== null && Object.hasOwn(words, key);
