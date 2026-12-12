import { describe, expect, test } from 'vitest';
import { baseBranchSentenceOf } from './base-branch';

// `baseBranchSentenceOf` (D120): a branch chosen is said whatever was detected; with none chosen,
// the default branch detected is followed; with neither, none found yet.
describe('What the base branch of a project says it is (D120)', () => {
  test('Given a branch chosen, then its name is said, whatever was detected', () => {
    expect(baseBranchSentenceOf('master', 'main')).toEqual({
      key: 'configure.baseBranch.chosen',
      values: { name: 'master' },
    });
  });

  test('Given none chosen, then the default branch detected is the one followed', () => {
    expect(baseBranchSentenceOf(null, 'main')).toEqual({
      key: 'configure.baseBranch.detected',
      values: { name: 'main' },
    });
  });

  test('Given none chosen and none detected, then it says none was found yet', () => {
    expect(baseBranchSentenceOf(null, null).key).toBe('configure.baseBranch.noneDetected');
  });
});
