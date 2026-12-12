import { describe, expect, test } from 'vitest';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';
import { WorktreesStateUtils } from '../../src/worktrees/utils/worktrees-state.utils';
import type { RunnerWorktreesBody } from '@tillerly/runner/protocol/worktrees/worktrees.types';

// WorktreesStateUtils.toldTo (D175): a listing a tenant asked is heard whole by that tenant and by
// another tenant of the person as its worktrees alone, never the ask nor the deletion it answers; a
// listing nobody asked is heard whole by every tenant.

const states = new WorktreesStateUtils(new RunnerAnswerUtils());
const ASKED_AT = new Date('2026-12-01T10:00:00.000Z');

// A listing that answers a deletion and a listing Acme's page asked.
const asked: RunnerWorktreesBody = {
  askedAt: ASKED_AT,
  tenantId: 'tenant-acme',
  worktrees: [],
  failure: null,
  removal: { worktree: '0123456789abcdef', askedAt: ASKED_AT, failure: null },
};

describe('WorktreesStateUtils.toldTo: what each tenant of a person hears of a listing', () => {
  test('Given a listing a tenant asked, when that tenant hears it, then it hears it whole', () => {
    expect(states.toldTo(asked, 'tenant-acme')).toBe(asked);
  });

  test('Given a listing a tenant asked, when another tenant of the person hears it, then it hears the worktrees alone — never the ask nor the deletion it answers', () => {
    expect(states.toldTo(asked, 'tenant-personal')).toStrictEqual({
      askedAt: null,
      tenantId: 'tenant-acme',
      worktrees: [],
      failure: null,
      removal: null,
    });
  });

  test('Given a listing nobody asked, when any tenant hears it, then it hears it whole', () => {
    const unasked: RunnerWorktreesBody = {
      askedAt: null,
      tenantId: null,
      worktrees: null,
      failure: 'no folder',
      removal: null,
    };

    expect(states.toldTo(unasked, 'tenant-personal')).toBe(unasked);
  });
});
