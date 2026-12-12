import { describe, expect, test } from 'vitest';
import { MINUTE_MS } from '../../src/common/common.constants';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { SignInUseUtils } from '../../src/sign-ins/utils/sign-in-use.utils';

// When a sign-in's use is written again (D115, D122): not for one used within the minute, and for
// one last used over a minute ago.
const uses = new SignInUseUtils(new OptionalUtils());
const AT = new Date('2026-11-03T10:00:00Z');
const usedBefore = (ms: number) => ({
  id: 's',
  userId: 'u',
  lastUsedAt: new Date(AT.getTime() - ms),
});

describe("SignInUseUtils: when a sign-in's use is written again (D115, D122)", () => {
  test('Given a sign-in used within the minute, when a request reads it, then its use is not written', () => {
    expect(uses.dueOf(usedBefore(MINUTE_MS), AT)).toEqual([]);
  });

  test('Given a sign-in last used over a minute ago, when a request reads it, then its use is written', () => {
    const live = usedBefore(MINUTE_MS + 1);

    expect(uses.dueOf(live, AT)).toEqual([live]);
  });
});
