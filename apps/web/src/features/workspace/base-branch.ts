import type { GroupKey } from '@/lib/i18n/keys';

// What the Base branch field of a project's form says it is (D120), as a key of the bundle and its
// values: the branch chosen, the default branch followed, or none found yet.
export interface BaseBranchSentence {
  key: GroupKey<'workspace', 'configure.baseBranch'>;
  values: { name: string };
}

// What the base branch of the project's form says it is (D120): the branch chosen, else the default
// branch detected — followed, so that a new default is followed too —, else that none was found yet.
export const baseBranchSentenceOf = (
  chosen: string | null,
  detected: string | null,
): BaseBranchSentence => {
  if (chosen !== null) {
    return { key: 'configure.baseBranch.chosen', values: { name: chosen } };
  }
  if (detected !== null) {
    return { key: 'configure.baseBranch.detected', values: { name: detected } };
  }
  return { key: 'configure.baseBranch.noneDetected', values: { name: '' } };
};
