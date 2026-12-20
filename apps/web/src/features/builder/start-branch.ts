import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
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

// The branch Start's list leaves out: the base branch of the project it starts in, which a ticket's
// branch never is (D136, BRANCH_IS_BASE); none while the projects are read, or for a project unknown.
export const baseBranchOf = (
  projects: readonly Pick<ProjectView, 'id' | 'baseBranch'>[] | undefined,
  projectId: string,
): string | null => projects?.find(({ id }) => id === projectId)?.baseBranch ?? null;
