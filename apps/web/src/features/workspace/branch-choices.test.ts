import { describe, expect, test } from 'vitest';
import { offeredBranchesOf } from './branch-choices';

// Proves which branches a list offers: Start's leaves out the project's base branch (D136), a base
// branch's own list leaves out none.
const FOUND = [{ name: 'main' }, { name: 'release/07' }];

describe('offeredBranchesOf', () => {
  test('Given the branches found and the base branch left out, when the list is drawn, then every other is offered; with none left out, all of them', () => {
    expect(offeredBranchesOf(FOUND, 'main')).toEqual([{ name: 'release/07' }]);
    expect(offeredBranchesOf(FOUND, null)).toEqual(FOUND);
  });
});
