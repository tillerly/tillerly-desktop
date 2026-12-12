import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { PullRequest } from '../../src/connectors/code-hosts/code-hosts.interface';
import { PullRequestMatchUtils } from '../../src/work/pull-request-sync/utils/pull-request-match.utils';

// `PullRequestMatchUtils.movedHeadsOf`: the head a ticket's pull request moved to, as the code host
// abbreviates it — none when the code host says no head, or when it still prefixes the head the
// ticket holds; the abbreviation when the ticket holds none, or another commit.

const match = new PullRequestMatchUtils(new OptionalUtils());

const withHead = (headCommit: string | null): PullRequest => ({
  id: 1,
  title: 'PAY',
  state: 'open',
  sourceBranch: null,
  destinationBranch: null,
  author: null,
  authorIds: [],
  createdOn: null,
  updatedOn: null,
  mergeCommit: null,
  headCommit,
});

const STORED = 'abc1234def5678abc1234def5678abc1234def56';

describe('PullRequestMatchUtils.movedHeadsOf', () => {
  test('Given a head the code host does not say, or an empty one, when read, then the head has not moved', () => {
    expect(match.movedHeadsOf({ headCommit: STORED }, withHead(null))).toEqual([]);
    expect(match.movedHeadsOf({ headCommit: null }, withHead(''))).toEqual([]);
  });

  test('Given the abbreviation of the head the ticket holds, when read, then the head has not moved: no call', () => {
    expect(match.movedHeadsOf({ headCommit: STORED }, withHead('abc1234'))).toEqual([]);
  });

  test('Given another commit, or a ticket with no head yet, when read, then the abbreviation is the head to read whole', () => {
    expect(match.movedHeadsOf({ headCommit: STORED }, withHead('fff9999'))).toEqual(['fff9999']);
    expect(match.movedHeadsOf({ headCommit: null }, withHead('abc1234'))).toEqual(['abc1234']);
  });
});
