import type { GroupKey } from '@/lib/i18n/keys';

// What the Branch of Start says it is (D136): the sentence of the existing branch chosen, or of
// the new branch, named or not (`startBranchSentenceOf`).
export interface StartBranchSentence {
  key: GroupKey<'builder', 'start.branch'>;
  values: { name: string };
}

// What the Branch of Start says it is (D136): the existing branch chosen, else the new branch the
// ticket would start on — named when the list gave its name, else only said new.
export const startBranchSentenceOf = (
  chosen: string | null,
  newBranch: string | null,
): StartBranchSentence => {
  if (chosen !== null) {
    return { key: 'start.branch.chosen', values: { name: chosen } };
  }
  if (newBranch !== null) {
    return { key: 'start.branch.new', values: { name: newBranch } };
  }
  return { key: 'start.branch.newUnnamed', values: { name: '' } };
};
