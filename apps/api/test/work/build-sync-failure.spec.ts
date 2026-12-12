import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { CiError } from '../../src/connectors/ci/ci.errors';
import { BuildSyncFailureUtils } from '../../src/work/builds/utils/build-sync-failure.utils';
// `BuildSyncFailureUtils`: a repository the token does not read, a 5xx or a CI not reachable is one
// ticket's failure, skipped; a credential refused or a rate limit ends its owner's tick.

const failures = new BuildSyncFailureUtils(new ErrorUtils());
const REFUSED = [401];

describe('BuildSyncFailureUtils.endsTick: a failure of one ticket, or of every ticket of its owner', () => {
  test('Given a repository the token does not read (404), a 5xx or a CI not reachable, then it is the ticket’s own: the others are read', () => {
    expect(failures.endsTick(new CiError('not shown', 404), REFUSED)).toBe(false);
    expect(failures.endsTick(new CiError('GitHub answered 502', 502), REFUSED)).toBe(false);
    expect(failures.endsTick(new CiError('not reachable'), REFUSED)).toBe(false);
    expect(failures.endsTick(new Error('a bug'), REFUSED)).toBe(false);
  });

  test('Given the credential refused or the rate limit reached, then the owner’s tick ends: every other ticket would be refused too', () => {
    expect(failures.endsTick(new CiError('refused', 401), REFUSED)).toBe(true);
    expect(failures.endsTick(new CiError('rate limit', 429), REFUSED)).toBe(true);
  });
});

describe('BuildSyncFailureUtils.isolate: one ticket’s share of the tick', () => {
  test('Given a ticket whose repository the token does not read, then its cause is skipped and the tick goes on; given the rate limit, then it is thrown on, ending the owner’s tick', async () => {
    const skipped: string[] = [];

    await failures.isolate({
      work: () =>
        Promise.reject(new CiError('the repository is not among those the token reads', 404)),
      skipped: (cause) => skipped.push(cause),
      refusedStatuses: REFUSED,
    });
    const limited = failures.isolate({
      work: () => Promise.reject(new CiError('rate limit', 429)),
      skipped: (cause) => skipped.push(cause),
      refusedStatuses: REFUSED,
    });

    await expect(limited).rejects.toThrow('rate limit');
    expect(skipped).toEqual(['the repository is not among those the token reads']);
  });
});
