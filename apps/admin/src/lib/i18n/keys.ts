import type { Namespace, ParseKeys } from 'i18next';

// The keys of one group of a namespace of the bundle ('invitations', 'columns'): a table of one
// group types the values its sentences take, and a key of another group does not compile in it.
export type GroupKey<NS extends Namespace, G extends string> = Extract<
  ParseKeys<NS>,
  `${G}.${string}`
>;
