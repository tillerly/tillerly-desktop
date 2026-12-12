import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import { VendorFailureUtils } from '../../src/connectors/utils/vendor-failure.utils';
import { JiraError } from '../../src/providers/atlassian/tracker/jira.errors';
// `VendorFailureUtils`: a 404, a 403 and a failure that is not the vendor's are skipped with their
// cause; no credential, the vendor unreachable and a 401 end the tick — a code host's (Bitbucket) and a
// tracker's (Jira) alike; a tick ended by the vendor as a whole logs nothing, any other logs its cause.

const failures = new VendorFailureUtils(new ErrorUtils());

// The causes `isolate` handed to `skipped`, and what it threw on.
const isolated = async (error: Error): Promise<{ skipped: string[]; thrown: unknown }> => {
  const skipped: string[] = [];
  const thrown = await failures
    .isolate({
      work: () => Promise.reject(error),
      skipped: (cause) => skipped.push(cause),
    })
    .then(() => null)
    .catch((caught: unknown) => caught);
  return { skipped, thrown };
};

describe('VendorFailureUtils.isolate', () => {
  test('Given a pull request Bitbucket does not know (404), when its share fails, then it is skipped with its cause and the tick goes on', async () => {
    const error = new BitbucketError('Bitbucket answered 404 for …/pullrequests/7', 404);

    expect(await isolated(error)).toEqual({
      skipped: ['Bitbucket answered 404 for …/pullrequests/7'],
      thrown: null,
    });
  });

  test('Given a repository the token may not read (403), when its share fails, then it is skipped', async () => {
    const { skipped, thrown } = await isolated(new BitbucketError('refused (403)', 403));

    expect({ skipped, thrown }).toEqual({ skipped: ['refused (403)'], thrown: null });
  });

  test('Given a failure that is not Bitbucket, when its share fails, then it is skipped', async () => {
    expect(await isolated(new Error('database is locked'))).toEqual({
      skipped: ['database is locked'],
      thrown: null,
    });
  });

  test('Given Bitbucket as a whole failing (no credential, unreachable, 401), when a share fails, then the tick ends', async () => {
    for (const error of [
      new BitbucketError('Bitbucket has no credential'),
      new BitbucketError('Bitbucket API not reachable: fetch failed'),
      new BitbucketError('Bitbucket refused the credential (401)', 401),
    ]) {
      expect(await isolated(error)).toEqual({ skipped: [], thrown: error });
    }
  });

  test('Given Jira as a whole failing (no credential, 401), when a ticket’s share fails, then the tick ends; a 404 on one ticket is skipped', async () => {
    const unreadable = [new JiraError('Jira has no credential'), new JiraError('refused', 401)];
    for (const error of unreadable) {
      expect(await isolated(error)).toEqual({ skipped: [], thrown: error });
    }
    expect(await isolated(new JiraError('Jira answered 404', 404))).toEqual({
      skipped: ['Jira answered 404'],
      thrown: null,
    });
  });

  test('Given a share that succeeds, when it runs, then nothing is skipped', async () => {
    const skipped: string[] = [];

    await failures.isolate({ work: () => Promise.resolve(), skipped: (c) => skipped.push(c) });

    expect(skipped).toEqual([]);
  });
});

describe('VendorFailureUtils.causeOf', () => {
  test('Given a tick ended by Bitbucket as a whole, when reported, then it has no cause to log', () => {
    expect(failures.causeOf(new BitbucketError('Bitbucket has no credential'))).toBeNull();
  });

  test('Given a tick ended by anything else, when reported, then its cause is logged', () => {
    expect(failures.causeOf(new Error('database is locked'))).toBe('database is locked');
  });
});
