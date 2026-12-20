import { describe, expect, test } from 'vitest';
import { projectView } from '@/mocks/fixtures/workspace';
import { baseBranchOf, startBranchSentenceOf } from './start-branch';

// Proves what the Branch of Start says (D136): the existing branch chosen named, else the new
// branch, named when the list gave its name.
describe('startBranchSentenceOf: what the Branch of Start says (D136)', () => {
  test('Given an existing branch chosen, then it is named', () => {
    expect(startBranchSentenceOf('PAYX-1-spike', 'fix/PAYX-1')).toEqual({
      key: 'start.branch.chosen',
      values: { name: 'PAYX-1-spike' },
    });
  });

  test('Given none chosen, then the new branch is named, or only said new when unknown', () => {
    expect(startBranchSentenceOf(null, 'fix/PAYX-1')).toEqual({
      key: 'start.branch.new',
      values: { name: 'fix/PAYX-1' },
    });
    expect(startBranchSentenceOf(null, null).key).toBe('start.branch.newUnnamed');
  });
});

describe('baseBranchOf: the branch Start’s list leaves out (D136)', () => {
  test('Given the projects read, when Start’s list is drawn for one, then its base branch; none for a project unknown or before they are read', () => {
    const projects = [projectView({ id: 'project-a', baseBranch: 'main' })];
    expect(baseBranchOf(projects, 'project-a')).toBe('main');
    expect(baseBranchOf(projects, 'project-b')).toBeNull();
    expect(baseBranchOf(undefined, 'project-a')).toBeNull();
  });
});
