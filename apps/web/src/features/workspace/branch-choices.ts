// The values of the choices of a branch list that are not branches: each holds a `:`, which git never
// takes in a branch's name, so that no branch of the code host is ever the same choice (cmdk selects
// items by value).
export const FIRST_CHOICE = ':first-choice';
export const LOAD_MORE = ':load-more-branches';

// The branches a list offers: those the code host found, but the one it leaves out — the project's
// base branch for Start, which never takes it (D136) —; none left out for a base branch's own list.
export const offeredBranchesOf = <B extends { name: string }>(
  found: readonly B[],
  excluded: string | null,
): B[] => found.filter(({ name }) => name !== excluded);
