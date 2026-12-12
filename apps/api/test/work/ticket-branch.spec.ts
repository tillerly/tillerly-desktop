import { describe, expect, test } from 'vitest';
import type { TicketTracker } from '../../src/connectors/trackers/ticket-tracker.port';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';

// `TicketBranchUtils.newBranchOf` (D136): the branch a ticket starts on when none was chosen — its
// prefix by its type (`feat` for a story or a task, `fix` for a bug or a session of no type), then
// its key, or the segment its tracker makes of it.

const branches = new TicketBranchUtils();

describe('TicketBranchUtils.newBranchOf: the branch a ticket starts on when none was chosen (D136)', () => {
  test.each([
    ['a story', 'story' as const, 'feat/PAY-9'],
    ['a task', 'task' as const, 'feat/PAY-9'],
    ['a bug', 'bug' as const, 'fix/PAY-9'],
    ['a session that knows no type: a review, a fix of the build', null, 'fix/PAY-9'],
  ])('Given %s, then its prefix is its type’s, then its key', (_case, type, branch) => {
    expect(branches.newBranchOf({ key: 'PAY-9', type, tracker: null })).toBe(branch);
  });

  test('Given a tracker that makes a segment of its keys, then the segment follows the prefix', () => {
    const tracker = { branchSegmentOf: () => 'acme-checkout-9' } as unknown as TicketTracker;

    expect(branches.newBranchOf({ key: 'acme/checkout#9', type: 'story', tracker })).toBe(
      'feat/acme-checkout-9',
    );
  });
});
