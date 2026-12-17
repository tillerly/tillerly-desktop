import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { PullRequest } from '../../src/connectors/code-hosts/code-hosts.interface';
import { PullRequestMatchUtils } from '../../src/work/pull-request-sync/utils/pull-request-match.utils';

// `PullRequestMatchUtils.movedHeadsOf`: the head a ticket's pull request moved to, as the code host
// abbreviates it — none when the code host says no head, or when it still prefixes the head the
// ticket holds; the abbreviation when the ticket holds none, or another commit.
//
// `PullRequestMatchUtils.ofLifecycle`: of a branch's pull requests, an open one before any other,
// whatever their dates; then the newest, one the code host does not date last.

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

const ofBranch = (
  id: number,
  state: PullRequest['state'],
  createdOn: string | null,
): PullRequest => ({
  id,
  title: 'PAY',
  state,
  sourceBranch: 'feature/PAY-1',
  destinationBranch: 'main',
  author: null,
  authorIds: [],
  createdOn,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
});

describe('PullRequestMatchUtils.ofLifecycle', () => {
  const ticket = { branch: 'feature/PAY-1', claimedAt: new Date('2026-12-01T10:00:00Z') };
  const idOf = (pullRequests: readonly PullRequest[]) =>
    match.ofLifecycle(pullRequests, ticket)?.id;

  test('Given an open pull request and a merged one created after it, when the ticket’s is looked for, then it is the open one, in any order — what the next tick, which reads the open ones first, would take', () => {
    const open = ofBranch(1, 'open', '2026-12-02T10:00:00Z');
    const merged = ofBranch(2, 'merged', '2026-12-03T10:00:00Z');

    expect(idOf([open, merged])).toBe(1);
    expect(idOf([merged, open])).toBe(1);
  });

  test('Given pull requests the code host does not date beside dated ones, when the ticket’s is looked for, then it is the newest dated, in any order; none dated, one is taken', () => {
    const undated = ofBranch(1, 'merged', null);
    const older = ofBranch(2, 'merged', '2026-12-02T10:00:00Z');
    const newer = ofBranch(3, 'merged', '2026-12-03T10:00:00Z');

    expect(idOf([older, undated, newer])).toBe(3);
    expect(idOf([newer, undated, older])).toBe(3);
    expect(idOf([undated])).toBe(1);
  });
});
