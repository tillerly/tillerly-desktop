import { describe, expect, test } from 'vitest';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { NotFoundError, ForbiddenError } from '../../src/common/domain-error';

// The one owner rule of every kind of work (D68–D70), `OwnershipUtils.refusalOf`: no row is not
// found whoever asks, another member's is refused as theirs, the viewer's own passes.
class Missing extends NotFoundError {
  readonly code = 'MISSING';
}

class Another extends ForbiddenError {
  readonly code = 'ANOTHER';
}

const ownership = new OwnershipUtils();
const viewer = { tenantId: 'org-1', memberId: 'member-1' };
const refusals = { missing: () => new Missing('gone'), another: () => new Another('theirs') };

describe('Whose a piece of work is', () => {
  test('Given no row in the organization, when it is checked, then it is not found, whoever asks', () => {
    expect(ownership.refusalOf({ ownerId: null, viewer }, refusals)).toBeInstanceOf(Missing);
  });

  test("Given another member's row, when it is checked, then it is refused as theirs", () => {
    expect(ownership.refusalOf({ ownerId: 'member-2', viewer }, refusals)).toBeInstanceOf(Another);
  });

  test("Given the viewer's own row, when it is checked, then nothing refuses it", () => {
    expect(ownership.refusalOf({ ownerId: 'member-1', viewer }, refusals)).toBeNull();
  });
});
